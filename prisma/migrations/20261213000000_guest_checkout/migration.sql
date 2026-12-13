ALTER TABLE "Order"
  DROP CONSTRAINT "Order_userId_fkey";

ALTER TABLE "Order"
  ALTER COLUMN "userId" DROP NOT NULL,
  ADD COLUMN "guestSessionKeyHash" TEXT;

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Order_guestSessionKeyHash_idx" ON "Order"("guestSessionKeyHash");
