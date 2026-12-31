CREATE TYPE "PricingMode" AS ENUM ('FIXED', 'REQUEST');

ALTER TABLE "ProductVariant"
ADD COLUMN "priceMode" "PricingMode" NOT NULL DEFAULT 'FIXED',
ALTER COLUMN "price" DROP NOT NULL;

ALTER TABLE "ProductVariant"
ADD CONSTRAINT "ProductVariant_priceMode_price_check"
CHECK (
  ("priceMode" = 'FIXED' AND "price" IS NOT NULL)
  OR ("priceMode" = 'REQUEST' AND "price" IS NULL)
);
