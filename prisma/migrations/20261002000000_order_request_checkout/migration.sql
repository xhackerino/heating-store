ALTER TYPE "OrderStatus" ADD VALUE 'CONTACTED';
ALTER TYPE "OrderStatus" ADD VALUE 'IN_PROGRESS';

ALTER TABLE "Order"
ADD COLUMN "deliveryAddress" TEXT,
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");
