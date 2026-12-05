import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getCustomerId } from "@/lib/customer-auth";

export const CART_COOKIE = "coastal_cart";
const CART_TTL_SECONDS = 60 * 60 * 24 * 180;

export function newCartToken() {
  return randomBytes(32).toString("base64url");
}

export function setCartCookie(token: string) {
  return {
    name: CART_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: CART_TTL_SECONDS,
    },
  };
}

export async function getCartIdentity() {
  const cookieStore = await cookies();
  const customerId = await getCustomerId();
  const token = cookieStore.get(CART_COOKIE)?.value;
  const sessionKey = token && /^[A-Za-z0-9_-]{40,50}$/.test(token) ? token : null;
  return { customerId, sessionKey };
}

export async function mergeGuestCart(
  transaction: Prisma.TransactionClient,
  userId: string,
  sessionKey: string | null,
) {
  if (!sessionKey) return;
  const guestCart = await transaction.cart.findUnique({
    where: { sessionKey },
    include: { items: true },
  });
  if (!guestCart) return;

  const customerCart = await transaction.cart.findUnique({
    where: { userId },
    include: { items: true },
  });
  if (!customerCart) {
    await transaction.cart.update({
      where: { id: guestCart.id },
      data: { userId, sessionKey: null },
    });
    return;
  }

  for (const guestItem of guestCart.items) {
    const existing = customerCart.items.find(
      (item) => item.productId === guestItem.productId
        && item.variantId === guestItem.variantId
        && item.configurationKey === guestItem.configurationKey,
    );
    if (existing) {
      await transaction.cartItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(existing.quantity + guestItem.quantity, 20) },
      });
    } else {
      await transaction.cartItem.update({
        where: { id: guestItem.id },
        data: { cartId: customerCart.id, quantity: Math.min(guestItem.quantity, 20) },
      });
    }
  }
  await transaction.cart.delete({ where: { id: guestCart.id } });
}

export async function getOrCreateCart(input: { customerId: string | null; sessionKey: string | null }) {
  if (input.customerId) {
    return prisma.cart.upsert({
      where: { userId: input.customerId },
      create: { userId: input.customerId },
      update: {},
    });
  }

  if (!input.sessionKey) throw new Error("A guest cart requires a session key.");
  return prisma.cart.upsert({
    where: { sessionKey: input.sessionKey },
    create: { sessionKey: input.sessionKey },
    update: {},
  });
}
