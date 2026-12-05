import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCustomer } from "@/lib/customer-auth";
import { prisma } from "@/lib/db";
import { isSameOriginRequest } from "@/lib/http";

const applicationSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  taxId: z.string().trim().max(30).optional().default(""),
});

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  }

  const parsed = applicationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_application" }, { status: 400 });
  if (customer.wholesaleStatus === "APPROVED") {
    return NextResponse.json({ error: "application_already_approved" }, { status: 409 });
  }
  if (customer.wholesaleStatus === "PENDING") {
    return NextResponse.json({ error: "application_already_pending" }, { status: 409 });
  }

  const existing = await prisma.wholesaleProfile.findUnique({
    where: { userId: customer.id },
    select: { approvalStatus: true },
  });
  if (existing?.approvalStatus === "APPROVED") {
    return NextResponse.json({ error: "application_already_approved" }, { status: 409 });
  }
  if (existing?.approvalStatus === "PENDING") {
    return NextResponse.json({ error: "application_already_pending" }, { status: 409 });
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.wholesaleProfile.upsert({
      where: { userId: customer.id },
      create: {
        userId: customer.id,
        businessName: parsed.data.businessName,
        taxId: parsed.data.taxId || null,
        approvalStatus: "PENDING",
      },
      update: {
        businessName: parsed.data.businessName,
        taxId: parsed.data.taxId || null,
        approvalStatus: "PENDING",
        reviewedAt: null,
      },
    });
    await transaction.user.update({
      where: { id: customer.id },
      data: { wholesaleStatus: "PENDING" },
    });
  });

  return NextResponse.json({ ok: true, status: "PENDING" }, { status: 201 });
}
