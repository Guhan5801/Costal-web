import { headers } from "next/headers";

export async function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function getRequestAddress() {
  const requestHeaders = await headers();
  return requestHeaders.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    ?? requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? requestHeaders.get("x-real-ip")
    ?? "unknown";
}
