import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export const CUSTOMER_COOKIE = "coastal_customer";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

function getSessionSecret() {
  const secret = process.env.COASTAL_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("COASTAL_SESSION_SECRET must be set to at least 32 characters.");
  }
  return secret;
}

function sign(payload: string) {
  return createHmac("sha256", getSessionSecret()).update(payload).digest();
}

export function verifyOtpHash(phone: string, code: string) {
  return createHmac("sha256", getSessionSecret()).update(`otp:${phone}:${code}`).digest("hex");
}

export function createSessionToken(userId: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${userId}:${expiresAt}`;
  const encoded = Buffer.from(payload).toString("base64url");
  return { value: `${encoded}.${sign(payload).toString("base64url")}`, maxAge: SESSION_TTL_SECONDS };
}

export function verifySessionToken(token: string | undefined) {
  if (!token) return null;
  const [encodedPayload, encodedSignature] = token.split(".");
  if (!encodedPayload || !encodedSignature) return null;

  let payload: string;
  let signature: Buffer;
  try {
    payload = Buffer.from(encodedPayload, "base64url").toString("utf8");
    signature = Buffer.from(encodedSignature, "base64url");
  } catch {
    return null;
  }

  const expected = sign(payload);
  if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) return null;
  const match = /^([a-z0-9]{20,32}):(\d{10})$/i.exec(payload);
  if (!match || Number(match[2]) <= Math.floor(Date.now() / 1000)) return null;
  return match[1];
}

export async function getCustomerId() {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(CUSTOMER_COOKIE)?.value);
}

export async function getCustomer() {
  const userId = await getCustomerId();
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, phone: true, name: true, role: true, wholesaleStatus: true },
  });
}

export async function requireCustomer() {
  const customer = await getCustomer();
  if (!customer || customer.role !== "CUSTOMER") return null;
  return customer;
}
