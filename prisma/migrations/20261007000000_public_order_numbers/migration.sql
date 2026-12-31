CREATE SEQUENCE "OrderPublicNumberSeq" START WITH 10001 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;

ALTER TABLE "Order" ADD COLUMN "orderNumber" TEXT;

WITH ranked_orders AS (
  SELECT "id", "createdAt", ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, "number" ASC) AS position
  FROM "Order"
)
UPDATE "Order" AS orders
SET "orderNumber" = 'HS-' || TO_CHAR(ranked_orders."createdAt", 'YY') || '-' || LPAD((10000 + ranked_orders.position)::TEXT, 5, '0')
FROM ranked_orders
WHERE orders."id" = ranked_orders."id";

ALTER TABLE "Order" ALTER COLUMN "orderNumber" SET NOT NULL;
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

SELECT SETVAL('"OrderPublicNumberSeq"', 10000 + (SELECT COUNT(*) FROM "Order"), TRUE);
