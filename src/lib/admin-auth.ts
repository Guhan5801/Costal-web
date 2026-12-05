import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const ADMIN_COOKIE = "coastal_admin";

function getSessionSecret() {
  const secret = process.env.COASTAL_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("COASTAL_SESSION_SECRET must be set to at least 32 characters.");
  }
  return secret;
}

export async function isAdminSession() {
  const cookie = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!cookie) return false;
  const [encodedPayload, signature] = cookie.split(".");
  if (!encodedPayload || !signature) return false;

  const payload = Buffer.from(encodedPayload, "base64url").toString("utf8");
  const expected = createHmac("sha256", getSessionSecret()).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;

  const match = /^admin:(\d+)$/.exec(payload);
  return Boolean(match && Number(match[1]) > Math.floor(Date.now() / 1000));
}

export async function requireAdmin() {
  if (!(await isAdminSession())) redirect("/admin/login");
}
