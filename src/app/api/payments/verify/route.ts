import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireCustomer } from "@/lib/customer-auth";
import { isSameOriginRequest } from "@/lib/http";
import { recordRazorpayPaymentCapture } from "@/lib/order-history";
import { fetchRazorpayPayment, verifyCheckoutSignature } from "@/lib/razorpay";

const verifySchema = z.object({
  orderNumber: z.string().regex(/^CST[A-Z0-9]{8,32}$/),
  razorpay_order_id: z.string().min(5).max(64),
  razorpay_payment_id: z.string().min(5).max(64),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i),
});

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_payment_details" }, { status: 400 });

  const { orderNumber, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  if (!verifyCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    return NextResponse.json({ error: "payment_signature_invalid" }, { status: 400 });
  }
  const payment = await prisma.payment.findFirst({
    where: {
      razorpayOrderId: razorpay_order_id,
      order: { orderNumber, userId: customer.id },
    },
    include: { order: true },
  });
  if (!payment) return NextResponse.json({ error: "payment_not_found" }, { status: 404 });
  if (payment.status === "REFUNDED" || payment.order.paymentStatus === "REFUNDED") {
    return NextResponse.json({ error: "payment_already_refunded" }, { status: 409 });
  }

  const gatewayPayment = await fetchRazorpayPayment(razorpay_payment_id);
  if (
    gatewayPayment.order_id !== razorpay_order_id
    || gatewayPayment.amount !== payment.amountPaise
    || gatewayPayment.currency !== "INR"
  ) {
    return NextResponse.json({ error: "payment_details_mismatch" }, { status: 400 });
  }
  if (gatewayPayment.status !== "captured") {
    return NextResponse.json({ ok: true, status: gatewayPayment.status, orderNumber }, { status: 202 });
  }

  await prisma.$transaction((transaction) =>
    recordRazorpayPaymentCapture(transaction, payment.id, payment.orderId, razorpay_payment_id),
  );
  return NextResponse.json({ ok: true, status: "captured", orderNumber });
}
