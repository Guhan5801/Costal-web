CREATE TYPE "ProductAvailability" AS ENUM ('AVAILABLE', 'OUT_OF_STOCK');

ALTER TABLE "Product"
  ADD COLUMN "availability" "ProductAvailability" NOT NULL DEFAULT 'AVAILABLE';

CREATE TYPE "OrderHistoryEventType" AS ENUM (
  'ORDER_PLACED',
  'PAYMENT_CONFIRMED',
  'PAYMENT_FAILED',
  'STATUS_CHANGED',
  'RETURN_REQUESTED',
  'RETURN_APPROVED',
  'RETURN_REJECTED'
);

CREATE TYPE "OrderHistoryActor" AS ENUM ('CUSTOMER', 'OWNER', 'SYSTEM');

CREATE TABLE "OrderHistoryEvent" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "type" "OrderHistoryEventType" NOT NULL,
  "fromStatus" "OrderStatus",
  "toStatus" "OrderStatus",
  "actor" "OrderHistoryActor" NOT NULL DEFAULT 'SYSTEM',
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderHistoryEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderHistoryEvent_orderId_createdAt_idx"
  ON "OrderHistoryEvent"("orderId", "createdAt");

ALTER TABLE "OrderHistoryEvent"
  ADD CONSTRAINT "OrderHistoryEvent_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "OrderHistoryEvent" ("id", "orderId", "type", "toStatus", "actor", "createdAt")
SELECT md5('placed:' || "id"), "id", 'ORDER_PLACED', 'PENDING_PAYMENT', 'CUSTOMER', "createdAt"
FROM "Order";

INSERT INTO "OrderHistoryEvent" ("id", "orderId", "type", "toStatus", "actor", "note", "createdAt")
SELECT md5('status-snapshot:' || "id"), "id", 'STATUS_CHANGED', "status", 'SYSTEM',
       'Current status before order history was enabled.', "updatedAt"
FROM "Order"
WHERE "status" <> 'PENDING_PAYMENT';

INSERT INTO "OrderHistoryEvent" ("id", "orderId", "type", "fromStatus", "toStatus", "actor", "note", "createdAt")
SELECT md5('manual-payment:' || audit."id"), audit."entityId", 'PAYMENT_CONFIRMED',
       'PENDING_PAYMENT', 'CONFIRMED', 'OWNER', 'Payment confirmed before order history was enabled.', audit."createdAt"
FROM "AdminAuditLog" AS audit
JOIN "Order" AS order_record ON order_record."id" = audit."entityId"
WHERE audit."entity" = 'Order' AND audit."action" = 'MANUAL_PAYMENT_CONFIRMED';

INSERT INTO "OrderHistoryEvent" ("id", "orderId", "type", "fromStatus", "toStatus", "actor", "note", "createdAt")
SELECT md5('razorpay-payment:' || payment."id"), payment."orderId", 'PAYMENT_CONFIRMED',
       'PENDING_PAYMENT', 'CONFIRMED', 'SYSTEM', 'Payment captured before order history was enabled.', payment."updatedAt"
FROM "Payment" AS payment
WHERE payment."status" = 'CAPTURED'
  AND payment."provider" = 'RAZORPAY'
  AND NOT EXISTS (
    SELECT 1
    FROM "AdminAuditLog" AS audit
    WHERE audit."entity" = 'Order'
      AND audit."entityId" = payment."orderId"
      AND audit."action" = 'MANUAL_PAYMENT_CONFIRMED'
  );

INSERT INTO "OrderHistoryEvent" ("id", "orderId", "type", "actor", "note", "createdAt")
SELECT md5('failed-payment:' || payment."id"), payment."orderId", 'PAYMENT_FAILED',
       'SYSTEM', 'Payment attempt failed before order history was enabled.', payment."updatedAt"
FROM "Payment" AS payment
WHERE payment."status" = 'FAILED';

INSERT INTO "OrderHistoryEvent" ("id", "orderId", "type", "actor", "note", "createdAt")
SELECT md5('return-requested:' || request."id"), request."orderId", 'RETURN_REQUESTED',
       'CUSTOMER', 'Opening video and return request submitted.', request."requestedAt"
FROM "ReturnRequest" AS request;

INSERT INTO "OrderHistoryEvent" ("id", "orderId", "type", "actor", "note", "createdAt")
SELECT md5('return-reviewed:' || request."id"), request."orderId",
       CASE request."status"
         WHEN 'APPROVED' THEN 'RETURN_APPROVED'::"OrderHistoryEventType"
         ELSE 'RETURN_REJECTED'::"OrderHistoryEventType"
       END,
       'OWNER', 'Return request reviewed before order history was enabled.', request."reviewedAt"
FROM "ReturnRequest" AS request
WHERE request."reviewedAt" IS NOT NULL;
