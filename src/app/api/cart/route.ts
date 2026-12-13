import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCartIdentity, getOrCreateCart, setCartCookie } from "@/lib/cart";
import {
  buildCharmConfigurationSchema,
  calculateCartUnitPrice,
  getBuildCharmConfigurationKey,
  getBuildCharmSummary,
} from "@/lib/build-a-charm";
import { prisma } from "@/lib/db";
import { isSameOriginRequest } from "@/lib/http";

const addSchema = z.object({
  productSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  quantity: z.number().int().min(1).max(20).default(1),
  configuration: buildCharmConfigurationSchema.optional(),
});

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  }
  const identity = await getCartIdentity();
  if (!identity.customerId && !identity.sessionKey) return NextResponse.json({ items: [] });
  const cart = await prisma.cart.findFirst({
    where: identity.customerId ? { userId: identity.customerId } : { sessionKey: identity.sessionKey },
    include: {
      items: {
        include: { product: true, variant: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  return NextResponse.json({
    items: cart?.items.map((item) => ({
      id: item.id,
      slug: item.product.slug,
      categorySlug: item.product.categorySlug,
      name: item.product.slug === "build-a-charm" && item.configuration
        ? "Build-a-Charm"
        : item.product.name,
      image: item.product.image,
      quantity: item.quantity,
      unitPricePaise: calculateCartUnitPrice({
        productSlug: item.product.slug,
        retailPricePaise: item.product.retailPricePaise,
        variantPriceAdjustmentPaise: item.variant?.priceAdjustmentPaise ?? 0,
        configuration: item.configuration,
      }),
      variant: item.product.slug === "build-a-charm" && item.configuration
        ? getBuildCharmSummary(item.configuration)
        : item.variant?.label ?? null,
      available: item.product.published
        && item.product.availability === "AVAILABLE"
        && (item.product.categorySlug !== "cartoon-and-fan" || item.product.licenseVerified),
      unavailableReason: !item.product.published
        || (item.product.categorySlug === "cartoon-and-fan" && !item.product.licenseVerified)
        ? "NO_LONGER_AVAILABLE"
        : item.product.availability === "OUT_OF_STOCK"
          ? "OUT_OF_STOCK"
          : null,
    })) ?? [],
  });
}

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  }
  const body = await request.json().catch(() => null);
  const parsed = addSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid_cart_item" }, { status: 400 });
  if ((parsed.data.productSlug === "build-a-charm") !== Boolean(parsed.data.configuration)) {
    return NextResponse.json({ error: "invalid_charm_configuration" }, { status: 400 });
  }

  const product = await prisma.product.findFirst({
    where: {
      slug: parsed.data.productSlug,
      published: true,
      availability: "AVAILABLE",
      OR: [{ categorySlug: { not: "cartoon-and-fan" } }, { licenseVerified: true }],
    },
    select: { id: true },
  });
  if (!product) return NextResponse.json({ error: "product_unavailable" }, { status: 404 });

  const cookieStore = await cookies();
  const identity = await getCartIdentity();
  let token = identity.sessionKey;
  if (!identity.customerId && !token) {
    token = randomBytes(32).toString("base64url");
    const cookie = setCartCookie(token);
    cookieStore.set(cookie.name, cookie.value, cookie.options);
  }
  const cart = await getOrCreateCart({ customerId: identity.customerId, sessionKey: token });
  const configurationKey = parsed.data.configuration
    ? getBuildCharmConfigurationKey(parsed.data.configuration)
    : "";
  const existing = await prisma.cartItem.findUnique({
    where: {
      cartId_productId_configurationKey: {
        cartId: cart.id,
        productId: product.id,
        configurationKey,
      },
    },
  });
  const newQuantity = Math.min((existing?.quantity ?? 0) + parsed.data.quantity, 20);
  const item = existing
    ? await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: newQuantity } })
    : await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: product.id,
          quantity: parsed.data.quantity,
          configurationKey,
          ...(parsed.data.configuration ? { configuration: parsed.data.configuration } : {}),
        },
      });

  return NextResponse.json({ ok: true, itemId: item.id, quantity: newQuantity }, { status: 201 });
}
