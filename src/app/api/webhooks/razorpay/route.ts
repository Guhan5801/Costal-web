import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { recordRazorpayPaymentCapture } from "@/lib/order-history";
import { verifyWebhookSignature } from "@/lib/razorpay";

const eventSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({
      entity: z.object({
        id: z.string(),
        order_id: z.string(),
        amount: z.number().int(),
        currency: z.string(),
        status: z.string(),
      }),
    }).optional(),
  }),
});

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "invalid_webhook_signature" }, { status: 400 });
  }

  const eventId = request.headers.get("x-razorpay-event-id");
  if (!eventId || eventId.length > 200) {
    return NextResponse.json({ error: "missing_event_id" }, { status: 400 });
  }
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid_webhook_payload" }, { status: 400 });
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid_webhook_payload" }, { status: 400 });

  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  const eventRecord = await prisma.paymentWebhookEvent.upsert({
    where: { eventId },
    create: { eventId, eventType: parsed.data.event, payloadHash },
    update: {},
  });
  if (eventRecord.payloadHash !== payloadHash || eventRecord.eventType !== parsed.data.event) {
    return NextResponse.json({ error: "event_id_conflict" }, { status: 409 });
  }
  if (eventRecord.processedAt) return NextResponse.json({ received: true, duplicate: true });

  const paymentEntity = parsed.data.payload.payment?.entity;
  const isCaptured = parsed.data.event === "payment.captured" && paymentEntity;
  const isFailed = parsed.data.event === "payment.failed" && paymentEntity;
  if (isCaptured || isFailed) {
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: paymentEntity.order_id },
    });
    if (!payment) return NextResponse.json({ error: "payment_order_not_found" }, { status: 500 });
    if (isCaptured && (paymentEntity.amount !== payment.amountPaise || paymentEntity.currency !== "INR")) {
      return NextResponse.json({ error: "payment_amount_mismatch" }, { status: 400 });
    }
    const claimedAt = new Date();
    const processed = await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.paymentWebhookEvent.updateMany({
        where: { eventId, processedAt: null },
        data: { processedAt: claimedAt, paymentId: payment.id },
      });
      if (claimed.count !== 1) return false;

      if (isCaptured) {
        await recordRazorpayPaymentCapture(transaction, payment.id, payment.orderId, paymentEntity.id);
      } else {
        await transaction.payment.updateMany({
          where: { id: payment.id, status: { in: ["CREATED", "AUTHORIZED", "FAILED"] } },
          data: { status: "FAILED" },
        });
        await transaction.orderHistoryEvent.create({
          data: {
            orderId: payment.orderId,
            type: "PAYMENT_FAILED",
            actor: "SYSTEM",
            note: "Razorpay payment attempt failed.",
          },
        });
      }
      return true;
    });
    return NextResponse.json({ received: true, duplicate: !processed });
  }

  const processed = await prisma.paymentWebhookEvent.updateMany({
    where: { eventId, processedAt: null },
    data: { processedAt: new Date() },
  });
  return NextResponse.json({ received: true, duplicate: processed.count === 0 });
}
