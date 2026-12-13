import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireCustomer } from "@/lib/customer-auth";
import { getCartIdentity } from "@/lib/cart";
import { isSameOriginRequest } from "@/lib/http";
import { buildCharmConfigurationSchema, calculateCartUnitPrice, getBuildCharmSummary } from "@/lib/build-a-charm";
import { createGiftToken } from "@/lib/split-gift-token";
import { calculateShippingPaise } from "@/lib/shipping";
import { buildWhatsAppOrderUrl, normalizeWhatsAppNumber } from "@/lib/whatsapp-order";

const addressSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?91[6-9]\d{9}$/),
  line1: z.string().trim().min(5).max(160),
  line2: z.string().trim().max(160).optional().default(""),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/),
});
const checkoutSchema = z.object({
  checkoutKey: z.string().uuid(),
  address: addressSchema,
  splitGift: z.object({
    secondRecipient: addressSchema,
    firstMessage: z.string().trim().max(240).optional().default(""),
    secondMessage: z.string().trim().max(240).optional().default(""),
  }).optional(),
});

class CheckoutInventoryConflictError extends Error {}

function orderNumber() {
  return `CST${Date.now().toString(36).toUpperCase()}${randomBytes(3).toString("hex").toUpperCase()}`;
}

function snapshotName(snapshot: Prisma.JsonValue) {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) && "name" in snapshot) {
    const name = snapshot.name;
    if (typeof name === "string") return name;
  }
  return "Coastal charm";
}

function snapshotImage(snapshot: Prisma.JsonValue) {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) && "image" in snapshot) {
    const image = snapshot.image;
    if (typeof image === "string") return image;
  }
  return null;
}

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  const customer = await requireCustomer();
  const cartIdentity = await getCartIdentity();
  const guestSessionKeyHash = !customer && cartIdentity.sessionKey
    ? createHash("sha256").update(cartIdentity.sessionKey).digest("hex")
    : null;
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  if (!customer && !guestSessionKeyHash) return NextResponse.json({ error: "cart_empty" }, { status: 400 });
  const whatsappNumber = normalizeWhatsAppNumber(process.env.COASTAL_WHATSAPP_NUMBER);
  if (!whatsappNumber) return NextResponse.json({ error: "whatsapp_not_configured" }, { status: 503 });

  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_checkout_details" }, { status: 400 });
  const { address, checkoutKey, splitGift } = parsed.data;
  const ownsOrder = (order: { userId: string | null; guestSessionKeyHash: string | null }) => customer
    ? order.userId === customer.id && order.guestSessionKeyHash === null
    : order.userId === null && order.guestSessionKeyHash === guestSessionKeyHash;
  if (splitGift && (!process.env.COASTAL_GIFT_LINK_SECRET || process.env.COASTAL_GIFT_LINK_SECRET.length < 32)) {
    return NextResponse.json({ error: "gift_links_not_configured" }, { status: 503 });
  }

  let order = await prisma.order.findUnique({
    where: { checkoutKey },
    include: { payments: true, items: true },
  });
  if (order && !ownsOrder(order)) {
    return NextResponse.json({ error: "checkout_key_conflict" }, { status: 409 });
  }
  if (order && (
    order.status !== "PENDING_PAYMENT"
    || order.paymentStatus !== "CREATED"
    || !order.payments.some((payment) => payment.provider === "MANUAL_WHATSAPP")
  )) {
    return NextResponse.json({ error: "order_already_submitted" }, { status: 409 });
  }

  if (!order) {
    const cartWhere = customer
      ? { userId: customer.id }
      : { sessionKey: cartIdentity.sessionKey! };
    const cart = await prisma.cart.findUnique({
      where: cartWhere,
      include: {
        items: {
          include: { product: true, variant: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    const purchasableItems = cart?.items.filter((item) =>
      item.product.published
      && item.product.availability === "AVAILABLE"
      && (item.product.categorySlug !== "cartoon-and-fan" || item.product.licenseVerified),
    ) ?? [];
    if (!cart || !purchasableItems.length) return NextResponse.json({ error: "cart_empty" }, { status: 400 });
    if (purchasableItems.length !== cart.items.length) {
      return NextResponse.json({ error: "cart_contains_unavailable_items" }, { status: 409 });
    }
    const pairItems = purchasableItems.filter((item) => item.product.categorySlug === "pairs-and-bff");
    if (splitGift && (pairItems.length !== 1 || pairItems[0].quantity !== 1)) {
      return NextResponse.json({ error: "split_gift_requires_one_pair" }, { status: 400 });
    }

    const lineItems = purchasableItems.map((item) => ({
      item,
      unitPricePaise: calculateCartUnitPrice({
        productSlug: item.product.slug,
        retailPricePaise: item.product.retailPricePaise,
        variantPriceAdjustmentPaise: item.variant?.priceAdjustmentPaise ?? 0,
        configuration: item.configuration,
      }),
    }));
    const subtotalPaise = lineItems.reduce((total, line) => total + line.unitPricePaise * line.item.quantity, 0);
    const secondRecipientShippingPaise = splitGift
      ? calculateShippingPaise(splitGift.secondRecipient.state)
      : 0;
    const shippingPaise = calculateShippingPaise(address.state) + secondRecipientShippingPaise;
    const totalPaise = subtotalPaise + shippingPaise;
    if (!Number.isSafeInteger(subtotalPaise) || subtotalPaise < 100 || !Number.isSafeInteger(totalPaise)) {
      return NextResponse.json({ error: "invalid_order_total" }, { status: 400 });
    }

    try {
      order = await prisma.$transaction(async (transaction) => {
        const productIds = [...new Set(purchasableItems.map((item) => item.productId))];
        const availableProductCount = await transaction.product.count({
          where: {
            id: { in: productIds },
            published: true,
            availability: "AVAILABLE",
            OR: [{ categorySlug: { not: "cartoon-and-fan" } }, { licenseVerified: true }],
          },
        });
        if (availableProductCount !== productIds.length) throw new CheckoutInventoryConflictError();

        const createdOrder = await transaction.order.create({
          data: {
            ...(customer ? { userId: customer.id } : { guestSessionKeyHash }),
            orderNumber: orderNumber(),
            checkoutKey,
            status: "PENDING_PAYMENT",
            paymentStatus: "CREATED",
            subtotalPaise,
            shippingPaise,
            totalPaise,
            addressSnapshot: { ...address, country: "IN" },
            dispatchEstimate: "5-6 days",
            items: {
              create: lineItems.map(({ item, unitPricePaise }) => {
                const isSplitPair = splitGift && item.product.categorySlug === "pairs-and-bff";
                const giftToken = isSplitPair ? createGiftToken() : null;
                return {
                  productId: item.productId,
                  variantId: item.variantId,
                  productSnapshot: {
                    name: item.product.slug === "build-a-charm" ? "Build-a-Charm" : item.product.name,
                    slug: item.product.slug,
                    image: item.product.image,
                    variant: item.product.slug === "build-a-charm" && item.configuration
                      ? getBuildCharmSummary(item.configuration)
                      : item.variant?.label ?? null,
                  },
                  configuration: item.product.slug === "build-a-charm"
                    ? buildCharmConfigurationSchema.parse(item.configuration)
                    : Prisma.DbNull,
                  quantity: item.quantity,
                  unitPricePaise,
                  ...(isSplitPair && giftToken && splitGift ? {
                    splitGift: {
                      create: {
                        tokenHash: giftToken.tokenHash,
                        tokenEncrypted: giftToken.tokenEncrypted,
                        firstRecipient: address,
                        secondRecipient: splitGift.secondRecipient,
                        firstMessage: splitGift.firstMessage || null,
                        secondMessage: splitGift.secondMessage || null,
                        extraShippingPaise: secondRecipientShippingPaise,
                      },
                    },
                  } : {}),
                };
              }),
            },
            payments: { create: { amountPaise: totalPaise, provider: "MANUAL_WHATSAPP" } },
          },
          include: { payments: true, items: true },
        });
        await transaction.orderHistoryEvent.create({
          data: {
            orderId: createdOrder.id,
            type: "ORDER_PLACED",
            toStatus: "PENDING_PAYMENT",
            actor: "CUSTOMER",
          },
        });
        await transaction.cartItem.deleteMany({
          where: { cartId: cart.id, id: { in: purchasableItems.map((item) => item.id) } },
        });
        return createdOrder;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      const inventoryConflict = error instanceof CheckoutInventoryConflictError
        || error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
      const existing = await prisma.order.findUnique({
        where: { checkoutKey },
        include: { payments: true, items: true },
      });
      if (!existing && inventoryConflict) {
        return NextResponse.json({ error: "cart_contains_unavailable_items" }, { status: 409 });
      }
      if (!existing) throw error;
      if (!ownsOrder(existing)) {
        return NextResponse.json({ error: "checkout_key_conflict" }, { status: 409 });
      }
      if (
        existing.status !== "PENDING_PAYMENT"
        || existing.paymentStatus !== "CREATED"
        || !existing.payments.some((payment) => payment.provider === "MANUAL_WHATSAPP")
      ) {
        return NextResponse.json({ error: "order_already_submitted" }, { status: 409 });
      }
      order = existing;
    }
  }

  if (!order) throw new Error("Checkout order creation completed without returning an order.");
  const items = order.items.map((item) => ({
    id: item.id,
    name: snapshotName(item.productSnapshot),
    quantity: item.quantity,
    unitPricePaise: item.unitPricePaise,
  }));
  const whatsappItems = order.items.map((item) => ({
    name: snapshotName(item.productSnapshot),
    quantity: item.quantity,
    unitPricePaise: item.unitPricePaise,
    imageUrl: snapshotImage(item.productSnapshot),
  }));

  return NextResponse.json({
    orderNumber: order.orderNumber,
    subtotalPaise: order.subtotalPaise,
    shippingPaise: order.shippingPaise,
    totalPaise: order.totalPaise,
    items,
    whatsappUrl: buildWhatsAppOrderUrl(
      whatsappNumber,
      order.orderNumber,
      order.subtotalPaise,
      order.shippingPaise,
      order.totalPaise,
      whatsappItems,
    ),
  });
}
