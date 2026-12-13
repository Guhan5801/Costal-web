"use server";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { CategorySlug } from "@/lib/product-validation";
import { getAllowedOrderTransitions, ORDER_STATUSES } from "@/lib/order-lifecycle";

const ADMIN_COOKIE = "coastal_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT = 5;

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function getSessionSecret() {
  const secret = process.env.COASTAL_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("COASTAL_SESSION_SECRET must be set to at least 32 characters.");
  }
  return secret;
}

async function getLoginKey() {
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for");
  const address = forwardedFor?.split(",")[0]?.trim() || requestHeaders.get("x-real-ip") || "unknown";
  return createHmac("sha256", getSessionSecret()).update(address).digest("hex");
}

async function consumeAdminLoginAttempt() {
  const key = await getLoginKey();
  const now = new Date();
  const cutoff = new Date(now.getTime() - LOGIN_WINDOW_MS);
  const blockedUntil = new Date(now.getTime() + LOGIN_WINDOW_MS);
  const [attempt] = await prisma.$queryRaw<Array<{ failedAttempts: number }>>`
    INSERT INTO "AdminLoginThrottle" ("key", "windowStartedAt", "failedAttempts", "blockedUntil", "updatedAt")
    VALUES (${key}, ${now}, 1, NULL, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "failedAttempts" = CASE
        WHEN "AdminLoginThrottle"."windowStartedAt" <= ${cutoff} THEN 1
        ELSE "AdminLoginThrottle"."failedAttempts" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "AdminLoginThrottle"."windowStartedAt" <= ${cutoff} THEN ${now}
        ELSE "AdminLoginThrottle"."windowStartedAt"
      END,
      "blockedUntil" = CASE
        WHEN "AdminLoginThrottle"."windowStartedAt" <= ${cutoff} THEN NULL
        WHEN "AdminLoginThrottle"."failedAttempts" + 1 >= ${LOGIN_LIMIT} THEN ${blockedUntil}
        ELSE "AdminLoginThrottle"."blockedUntil"
      END,
      "updatedAt" = ${now}
    RETURNING "failedAttempts"
  `;
  return attempt.failedAttempts;
}

export async function loginAdmin(formData: FormData) {
  if (!process.env.DATABASE_URL) {
    throw new Error("Set DATABASE_URL and run the database migration before enabling admin sign-in.");
  }
  const expectedPassword = process.env.COASTAL_ADMIN_PASSWORD;
  if (!expectedPassword || expectedPassword.length < 12) {
    throw new Error("Set COASTAL_ADMIN_PASSWORD to at least 12 characters before enabling admin access.");
  }
  const key = await getLoginKey();
  const attempts = await consumeAdminLoginAttempt();
  if (attempts > LOGIN_LIMIT) redirect("/admin/login?error=rate-limited");

  const password = formData.get("password");
  if (typeof password !== "string" || password.length < 12 || password.length > 256) {
    redirect("/admin/login?error=invalid");
  }
  if (!safeEqual(password, expectedPassword)) {
    redirect("/admin/login?error=invalid");
  }

  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `admin:${expiresAt}`;
  const signature = createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, `${Buffer.from(payload).toString("base64url")}.${signature}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  await prisma.adminLoginThrottle.deleteMany({ where: { key } });
  redirect("/admin");
}

export async function logoutAdmin() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

const productFormSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(600),
  categorySlug: CategorySlug,
  price: z.coerce.number().finite().min(1).max(100000),
  image: z.string().trim().min(1).max(500),
  badge: z.string().trim().min(2).max(32),
  licenseVerified: z.boolean(),
});

function createSlug(value: string) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}

function validateImagePath(value: string) {
  if (value.startsWith("/images/") && !value.includes("..")) return value;
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" || parsed.hostname !== "res.cloudinary.com") {
    throw new Error("Product images must be local /images/ assets or HTTPS Cloudinary URLs.");
  }
  return parsed.toString();
}

export async function createProduct(formData: FormData) {
  await requireAdmin();
  const values = productFormSchema.parse({
    name: formData.get("name"),
    description: formData.get("description"),
    categorySlug: formData.get("categorySlug"),
    price: formData.get("price"),
    image: formData.get("image"),
    badge: formData.get("badge"),
    licenseVerified: formData.get("licenseVerified") === "on",
  });
  if (values.categorySlug === "cartoon-and-fan" && !values.licenseVerified) {
    throw new Error("Cartoon & Fan products require verified licensing before publication.");
  }
  const image = validateImagePath(values.image);
  const slug = createSlug(values.name);
  if (!slug) throw new Error("Product name must include at least one letter or number.");

  await prisma.$transaction(async (transaction) => {
    const product = await transaction.product.create({
      data: {
        slug,
        name: values.name,
        description: values.description,
        categorySlug: values.categorySlug,
        retailPricePaise: Math.round(values.price * 100),
        badge: values.badge,
        image,
        availability: "AVAILABLE",
        licenseVerified: values.licenseVerified,
        published: true,
      },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: "PRODUCT_CREATED",
        entity: "Product",
        entityId: product.id,
        metadata: { slug: product.slug, name: product.name },
      },
    });
  });
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/admin");
  revalidatePath("/wholesale");
}

export async function updateProduct(formData: FormData) {
  await requireAdmin();
  const productId = z.string().cuid().parse(formData.get("productId"));
  const values = productFormSchema.parse({
    name: formData.get("name"),
    description: formData.get("description"),
    categorySlug: formData.get("categorySlug"),
    price: formData.get("price"),
    image: formData.get("image"),
    badge: formData.get("badge"),
    licenseVerified: formData.get("licenseVerified") === "on",
  });
  if (values.categorySlug === "cartoon-and-fan" && !values.licenseVerified) {
    throw new Error("Cartoon & Fan products require verified licensing before publication.");
  }
  const image = validateImagePath(values.image);
  const slug = createSlug(values.name);
  if (!slug) throw new Error("Product name must include at least one letter or number.");

  await prisma.$transaction(async (transaction) => {
    const product = await transaction.product.update({
      where: { id: productId },
      data: {
        slug,
        name: values.name,
        description: values.description,
        categorySlug: values.categorySlug,
        retailPricePaise: Math.round(values.price * 100),
        badge: values.badge,
        image,
        licenseVerified: values.licenseVerified,
      },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: "PRODUCT_UPDATED",
        entity: "Product",
        entityId: product.id,
        metadata: { slug: product.slug, name: product.name },
      },
    });
  });
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/admin");
}

export async function setProductAvailability(formData: FormData) {
  await requireAdmin();
  const values = z.object({
    productId: z.string().cuid(),
    availability: z.enum(["AVAILABLE", "OUT_OF_STOCK"]),
  }).parse({
    productId: formData.get("productId"),
    availability: formData.get("availability"),
  });
  await prisma.$transaction(async (transaction) => {
    const product = await transaction.product.update({
      where: { id: values.productId },
      data: { availability: values.availability },
      select: { id: true, slug: true, name: true, availability: true },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: `PRODUCT_AVAILABILITY_${product.availability}`,
        entity: "Product",
        entityId: product.id,
        metadata: { slug: product.slug, name: product.name, availability: product.availability },
      },
    });
  });
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/admin");
  revalidatePath("/wholesale");
}

export async function setProductPublished(formData: FormData) {
  await requireAdmin();
  const values = z.object({
    productId: z.string().cuid(),
    published: z.enum(["true", "false"]),
  }).parse({
    productId: formData.get("productId"),
    published: formData.get("published"),
  });
  const published = values.published === "true";
  await prisma.$transaction(async (transaction) => {
    const product = await transaction.product.update({
      where: { id: values.productId },
      data: { published },
      select: { id: true, slug: true, name: true },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: published ? "PRODUCT_RESTORED" : "PRODUCT_ARCHIVED",
        entity: "Product",
        entityId: product.id,
        metadata: { slug: product.slug, name: product.name },
      },
    });
  });
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/admin");
  revalidatePath("/wholesale");
}

export async function reviewWholesaleApplication(formData: FormData) {
  await requireAdmin();
  const profileId = z.string().cuid().parse(formData.get("profileId"));
  const decision = z.enum(["APPROVED", "REJECTED"]).parse(formData.get("decision"));
  const profile = await prisma.wholesaleProfile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true, approvalStatus: true, businessName: true },
  });
  if (!profile || profile.approvalStatus !== "PENDING") {
    throw new Error("Only pending wholesale applications can be reviewed.");
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.wholesaleProfile.update({
      where: { id: profile.id },
      data: { approvalStatus: decision, reviewedAt: new Date() },
    });
    await transaction.user.update({
      where: { id: profile.userId },
      data: { wholesaleStatus: decision },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: `WHOLESALE_${decision}`,
        entity: "WholesaleProfile",
        entityId: profile.id,
        metadata: { businessName: profile.businessName },
      },
    });
  });
  revalidatePath("/admin/wholesale");
  revalidatePath("/wholesale");
}

export async function saveWholesalePrice(formData: FormData) {
  await requireAdmin();
  const values = z.object({
    productId: z.string().cuid(),
    minimumQuantity: z.coerce.number().int().min(2).max(100_000),
    unitPriceRupees: z.coerce.number().int().min(1).max(100_000),
  }).parse({
    productId: formData.get("productId"),
    minimumQuantity: formData.get("minimumQuantity"),
    unitPriceRupees: formData.get("unitPriceRupees"),
  });
  const product = await prisma.product.findUnique({
    where: { id: values.productId },
    select: { id: true, name: true, published: true },
  });
  if (!product?.published) throw new Error("Wholesale prices can only be set for published products.");

  await prisma.$transaction(async (transaction) => {
    const price = await transaction.wholesalePrice.upsert({
      where: {
        productId_minimumQuantity: {
          productId: product.id,
          minimumQuantity: values.minimumQuantity,
        },
      },
      create: {
        productId: product.id,
        minimumQuantity: values.minimumQuantity,
        unitPricePaise: values.unitPriceRupees * 100,
      },
      update: { unitPricePaise: values.unitPriceRupees * 100 },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: "WHOLESALE_PRICE_SAVED",
        entity: "WholesalePrice",
        entityId: price.id,
        metadata: { productName: product.name, minimumQuantity: values.minimumQuantity },
      },
    });
  });
  revalidatePath("/admin/wholesale");
  revalidatePath("/wholesale");
}

export async function deleteWholesalePrice(formData: FormData) {
  await requireAdmin();
  const priceId = z.string().cuid().parse(formData.get("priceId"));
  await prisma.$transaction(async (transaction) => {
    const price = await transaction.wholesalePrice.delete({
      where: { id: priceId },
      select: { id: true, productId: true, minimumQuantity: true },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: "WHOLESALE_PRICE_DELETED",
        entity: "WholesalePrice",
        entityId: price.id,
        metadata: { productId: price.productId, minimumQuantity: price.minimumQuantity },
      },
    });
  });
  revalidatePath("/admin/wholesale");
  revalidatePath("/wholesale");
}

export async function reviewReturnRequest(formData: FormData) {
  await requireAdmin();
  const values = z.object({
    requestId: z.string().cuid(),
    decision: z.enum(["APPROVED", "REJECTED"]),
  }).parse({
    requestId: formData.get("requestId"),
    decision: formData.get("decision"),
  });
  await prisma.$transaction(async (transaction) => {
    const request = await transaction.returnRequest.findUnique({
      where: { id: values.requestId },
      select: { orderId: true },
    });
    if (!request) throw new Error("Return request not found.");
    const reviewed = await transaction.returnRequest.updateMany({
      where: { id: values.requestId, status: "SUBMITTED" },
      data: { status: values.decision, reviewedAt: new Date() },
    });
    if (reviewed.count !== 1) throw new Error("Only submitted return requests can be reviewed.");
    await transaction.orderHistoryEvent.create({
      data: {
        orderId: request.orderId,
        type: values.decision === "APPROVED" ? "RETURN_APPROVED" : "RETURN_REJECTED",
        actor: "OWNER",
        note: `Return request ${values.decision.toLowerCase()}.`,
      },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: `RETURN_REQUEST_${values.decision}`,
        entity: "ReturnRequest",
        entityId: values.requestId,
      },
    });
  });
  revalidatePath("/admin/returns");
  revalidatePath("/account");
}

export async function markManualPaymentReceived(formData: FormData) {
  await requireAdmin();
  const orderId = z.string().cuid().parse(formData.get("orderId"));
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: true },
  });
  const payment = order?.payments.find((item) => item.provider === "MANUAL_WHATSAPP");
  if (
    !order
    || order.status !== "PENDING_PAYMENT"
    || order.paymentStatus !== "CREATED"
    || !payment
    || payment.status !== "CREATED"
  ) {
    throw new Error("Only pending WhatsApp orders can be marked as paid.");
  }

  await prisma.$transaction(async (transaction) => {
    const updatedPayment = await transaction.payment.updateMany({
      where: { id: payment.id, provider: "MANUAL_WHATSAPP", status: "CREATED" },
      data: { status: "CAPTURED" },
    });
    const updatedOrder = await transaction.order.updateMany({
      where: { id: order.id, status: "PENDING_PAYMENT", paymentStatus: "CREATED" },
      data: { status: "CONFIRMED", paymentStatus: "CAPTURED" },
    });
    if (updatedPayment.count !== 1 || updatedOrder.count !== 1) {
      throw new Error("This order's payment status changed. Refresh and review the order again.");
    }
    await transaction.orderHistoryEvent.create({
      data: {
        orderId: order.id,
        type: "PAYMENT_CONFIRMED",
        fromStatus: "PENDING_PAYMENT",
        toStatus: "CONFIRMED",
        actor: "OWNER",
        note: "Manual payment verified by the owner.",
      },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: "MANUAL_PAYMENT_CONFIRMED",
        entity: "Order",
        entityId: order.id,
        metadata: { orderNumber: order.orderNumber, amountPaise: payment.amountPaise },
      },
    });
  });
  revalidatePath("/admin/orders");
  revalidatePath("/account");
}

export async function updateOrderStatus(formData: FormData) {
  await requireAdmin();
  const values = z.object({
    orderId: z.string().cuid(),
    status: z.enum(ORDER_STATUSES),
    note: z.string().trim().max(500).optional().default(""),
  }).parse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
    note: formData.get("note"),
  });

  await prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findUnique({
      where: { id: values.orderId },
      include: {
        historyEvents: {
          where: { type: "STATUS_CHANGED", toStatus: "REFUND_REQUESTED" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });
    if (!order) throw new Error("Order not found.");
    const previousStatus = order.historyEvents[0]?.fromStatus;
    const allowedStatuses = getAllowedOrderTransitions(order.status, order.paymentStatus, previousStatus);
    if (!allowedStatuses.includes(values.status)) {
      throw new Error("That order status change is not allowed. Refresh the order and try again.");
    }

    if (values.status === "REFUNDED") {
      const refundedPayment = await transaction.payment.updateMany({
        where: { orderId: order.id, status: "CAPTURED" },
        data: { status: "REFUNDED" },
      });
      if (refundedPayment.count === 0) {
        throw new Error("No captured payment is available to mark as refunded.");
      }
    }
    const updated = await transaction.order.updateMany({
      where: { id: order.id, status: order.status, paymentStatus: order.paymentStatus },
      data: {
        status: values.status,
        ...(values.status === "REFUNDED" ? { paymentStatus: "REFUNDED" } : {}),
      },
    });
    if (updated.count !== 1) throw new Error("This order changed. Refresh and try again.");
    await transaction.orderHistoryEvent.create({
      data: {
        orderId: order.id,
        type: "STATUS_CHANGED",
        fromStatus: order.status,
        toStatus: values.status,
        actor: "OWNER",
        note: values.note || null,
      },
    });
    await transaction.adminAuditLog.create({
      data: {
        action: `ORDER_STATUS_${values.status}`,
        entity: "Order",
        entityId: order.id,
        metadata: {
          orderNumber: order.orderNumber,
          fromStatus: order.status,
          toStatus: values.status,
          note: values.note || null,
        },
      },
    });
  });
  revalidatePath("/admin/orders");
  revalidatePath("/account");
}
