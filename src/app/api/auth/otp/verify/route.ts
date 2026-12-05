import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { CART_COOKIE, mergeGuestCart } from "@/lib/cart";
import { CUSTOMER_COOKIE, createSessionToken, verifyOtpHash } from "@/lib/customer-auth";
import { isSameOriginRequest } from "@/lib/http";
import { IndianPhone } from "@/lib/phone";

const requestSchema = z.object({
  phone: IndianPhone,
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
});
const MAX_ATTEMPTS = 5;

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  }

  const { phone, code } = parsed.data;
  const now = new Date();
  const challenge = await prisma.otpChallenge.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: now }, attempts: { lt: MAX_ATTEMPTS } },
    orderBy: { createdAt: "desc" },
  });
  if (!challenge) return NextResponse.json({ error: "code_expired" }, { status: 400 });

  const expected = Buffer.from(challenge.codeHash, "hex");
  const actual = Buffer.from(verifyOtpHash(phone, code), "hex");
  const isValid = expected.length === actual.length && timingSafeEqual(expected, actual);
  if (!isValid) {
    await prisma.otpChallenge.updateMany({
      where: {
        id: challenge.id,
        consumedAt: null,
        attempts: { lt: MAX_ATTEMPTS },
      },
      data: { attempts: { increment: 1 } },
    });
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }

  const cookieStore = await cookies();
  const guestCartKey = cookieStore.get(CART_COOKIE)?.value;
  const result = await prisma.$transaction(async (transaction) => {
    const consumed = await transaction.otpChallenge.updateMany({
      where: {
        id: challenge.id,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: challenge.attempts,
      },
      data: { consumedAt: now },
    });
    if (consumed.count !== 1) return null;

    const user = await transaction.user.upsert({
      where: { phone },
      create: { phone },
      update: {},
      select: { id: true, phone: true, role: true },
    });
    if (user.role !== "CUSTOMER") return null;

    await mergeGuestCart(transaction, user.id, guestCartKey && /^[A-Za-z0-9_-]{40,50}$/.test(guestCartKey) ? guestCartKey : null);
    return user;
  });

  if (!result) return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  const session = createSessionToken(result.id);
  const secure = process.env.NODE_ENV === "production";
  cookieStore.set(CUSTOMER_COOKIE, session.value, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: session.maxAge,
  });
  if (guestCartKey) cookieStore.delete(CART_COOKIE);
  return NextResponse.json({ ok: true, phone: result.phone });
}
