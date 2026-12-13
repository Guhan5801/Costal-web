import type { OrderStatus, PaymentStatus } from "@prisma/client";

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PROCESSING",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
  "REFUND_REQUESTED",
  "REFUNDED",
] as const satisfies readonly OrderStatus[];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Pending payment",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  DISPATCHED: "Dispatched",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUND_REQUESTED: "Refund requested",
  REFUNDED: "Refunded",
};

const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ["CANCELLED"],
  CONFIRMED: ["PROCESSING", "REFUND_REQUESTED"],
  PROCESSING: ["DISPATCHED", "REFUND_REQUESTED"],
  DISPATCHED: ["DELIVERED", "REFUND_REQUESTED"],
  DELIVERED: ["REFUND_REQUESTED"],
  CANCELLED: [],
  REFUND_REQUESTED: ["REFUNDED"],
  REFUNDED: [],
};

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function getAllowedOrderTransitions(
  status: OrderStatus,
  paymentStatus: PaymentStatus,
  restoreStatus?: OrderStatus | null,
) {
  const allowed = [...transitions[status]];
  if (status === "REFUND_REQUESTED" && restoreStatus && restoreStatus !== "REFUND_REQUESTED") {
    allowed.push(restoreStatus);
  }
  return allowed.filter((nextStatus) => {
    if (nextStatus === "REFUND_REQUESTED" || nextStatus === "REFUNDED") {
      return paymentStatus === "CAPTURED";
    }
    if (nextStatus === "CANCELLED") return paymentStatus !== "CAPTURED";
    return true;
  });
}
