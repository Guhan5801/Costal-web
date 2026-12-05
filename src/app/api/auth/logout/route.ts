import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE } from "@/lib/customer-auth";
import { isSameOriginRequest } from "@/lib/http";

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  (await cookies()).delete(CUSTOMER_COOKIE);
  return NextResponse.json({ ok: true });
}
