import { createHmac, randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isSameOriginRequest, getRequestAddress } from "@/lib/http";
import { IndianPhone } from "@/lib/phone";
import { sendLoginCode } from "@/lib/msg91";
import { verifyOtpHash } from "@/lib/customer-auth";

const requestSchema = z.object({ phone: IndianPhone });
const PHONE_LIMIT = 3;
const IP_LIMIT = 10;
const WINDOW_MS = 60 * 60 * 1000;

function rateKey(value: string) {
  const secret = process.env.COASTAL_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("COASTAL_SESSION_SECRET must be set to at least 32 characters.");
  return createHmac("sha256", secret).update(`otp-rate:${value}`).digest("hex");
}

async function consumeRateLimits(keys: string[]) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - WINDOW_MS);
  return prisma.$transaction(async (transaction) => {
    const results: Array<{ requestCount: number }> = [];
    for (const key of keys) {
      const [row] = await transaction.$queryRaw<Array<{ requestCount: number }>>`
        INSERT INTO "OtpRateLimit" ("key", "windowStartedAt", "requestCount", "blockedUntil", "updatedAt")
        VALUES (${key}, ${now}, 1, NULL, ${now})
        ON CONFLICT ("key") DO UPDATE SET
          "requestCount" = CASE
            WHEN "OtpRateLimit"."windowStartedAt" <= ${cutoff} THEN 1
            ELSE "OtpRateLimit"."requestCount" + 1
          END,
          "windowStartedAt" = CASE
            WHEN "OtpRateLimit"."windowStartedAt" <= ${cutoff} THEN ${now}
            ELSE "OtpRateLimit"."windowStartedAt"
          END,
          "blockedUntil" = CASE
            WHEN "OtpRateLimit"."windowStartedAt" <= ${cutoff} THEN NULL
            ELSE "OtpRateLimit"."blockedUntil"
          END,
          "updatedAt" = ${now}
        RETURNING "requestCount"
      `;
      results.push(row);
    }
    return results;
  });
}

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_phone" }, { status: 400 });
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  }
  if (!process.env.MSG91_AUTH_KEY || !process.env.MSG91_TEMPLATE_ID || !process.env.MSG91_SENDER_ID) {
    return NextResponse.json({ error: "otp_delivery_not_configured" }, { status: 503 });
  }

  const phone = parsed.data.phone;
  const ipAddress = await getRequestAddress();
  const keys = [rateKey(`phone:${phone}`)];
  if (ipAddress !== "unknown") keys.push(rateKey(`ip:${ipAddress}`));
  const limits = await consumeRateLimits(keys);
  if (limits.some((item, index) => item.requestCount > (index === 0 ? PHONE_LIMIT : IP_LIMIT))) {
    return NextResponse.json({ error: "otp_rate_limited" }, { status: 429 });
  }

  const code = randomInt(100_000, 1_000_000).toString();
  const now = new Date();
  const [, challenge] = await prisma.$transaction([
    prisma.otpChallenge.updateMany({
      where: { phone, consumedAt: null },
      data: { consumedAt: now },
    }),
    prisma.otpChallenge.create({
      data: {
        phone,
        codeHash: verifyOtpHash(phone, code),
        expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
        ipHash: ipAddress === "unknown" ? null : rateKey(`ip:${ipAddress}`),
      },
    }),
  ]);

  try {
    await sendLoginCode(phone, code);
  } catch (error) {
    await prisma.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    console.error("MSG91 OTP delivery failed:", error instanceof Error ? error.message : "unknown provider error");
    return NextResponse.json({ error: "otp_delivery_failed" }, { status: 502 });
  }

  return NextResponse.json({ ok: true, expiresInSeconds: 300, resendAfterSeconds: 45 });
}
