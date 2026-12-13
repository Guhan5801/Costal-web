import { NextResponse } from "next/server";
import { z } from "zod";
import { getCartIdentity } from "@/lib/cart";
import { prisma } from "@/lib/db";
import { isSameOriginRequest } from "@/lib/http";

const updateSchema = z.object({ quantity: z.number().int().min(1).max(20) });
type CartItemRouteContext = { params: Promise<{ itemId: string }> };

async function findOwnedItem(itemId: string) {
  const identity = await getCartIdentity();
  if (!identity.customerId && !identity.sessionKey) return null;
  return prisma.cartItem.findFirst({
    where: {
      id: itemId,
      cart: identity.customerId ? { userId: identity.customerId } : { sessionKey: identity.sessionKey },
    },
    select: {
      id: true,
      quantity: true,
      product: { select: { published: true, availability: true } },
    },
  });
}

export async function PATCH(request: Request, context: CartItemRouteContext) {
  if (!(await isSameOriginRequest(request))) return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  const { itemId } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_quantity" }, { status: 400 });
  const item = await findOwnedItem(z.string().cuid().safeParse(itemId).success ? itemId : "");
  if (!item) return NextResponse.json({ error: "cart_item_not_found" }, { status: 404 });
  if (
    parsed.data.quantity > item.quantity
    && (!item.product.published || item.product.availability !== "AVAILABLE")
  ) {
    return NextResponse.json({ error: "product_unavailable" }, { status: 409 });
  }
  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: parsed.data.quantity } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, context: CartItemRouteContext) {
  if (!(await isSameOriginRequest(request))) return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  const { itemId } = await context.params;
  const item = await findOwnedItem(z.string().cuid().safeParse(itemId).success ? itemId : "");
  if (!item) return NextResponse.json({ error: "cart_item_not_found" }, { status: 404 });
  await prisma.cartItem.delete({ where: { id: item.id } });
  return NextResponse.json({ ok: true });
}
