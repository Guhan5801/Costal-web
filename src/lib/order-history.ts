import type { OrderStatus, Prisma } from "@prisma/client";

export async function recordRazorpayPaymentCapture(
  transaction: Prisma.TransactionClient,
  paymentId: string,
  orderId: string,
  razorpayPaymentId: string,
) {
  const captured = await transaction.payment.updateMany({
    where: { id: paymentId, status: { in: ["CREATED", "AUTHORIZED", "FAILED"] } },
    data: { status: "CAPTURED", razorpayPaymentId },
  });
  if (captured.count !== 1) return false;

  const order = await transaction.order.findUnique({
    where: { id: orderId },
    select: { status: true, paymentStatus: true },
  });
  if (!order) throw new Error("The payment order no longer exists.");

  let nextStatus: OrderStatus = order.status;
  if (order.status === "PENDING_PAYMENT") nextStatus = "CONFIRMED";
  if (order.status === "CANCELLED") nextStatus = "REFUND_REQUESTED";

  const updatedOrder = await transaction.order.updateMany({
    where: { id: orderId, status: order.status, paymentStatus: order.paymentStatus },
    data: { status: nextStatus, paymentStatus: "CAPTURED" },
  });
  if (updatedOrder.count !== 1) throw new Error("The order changed while payment was being verified.");

  await transaction.orderHistoryEvent.create({
    data: {
      orderId,
      type: "PAYMENT_CONFIRMED",
      fromStatus: order.status,
      toStatus: nextStatus,
      actor: "SYSTEM",
      note: order.status === "CANCELLED"
        ? "Payment was captured after cancellation; owner review and refund are required."
        : "Razorpay payment captured.",
    },
  });
  return true;
}
