import type { PricingMode } from "@prisma/client";

export type PricingVariant = { priceMode: PricingMode; price: number | string | { toString(): string } | null; isAvailable?: boolean };
export type ProductPricingMode = PricingMode | "MIXED";

export function summarizePricing(variants: PricingVariant[]) {
  const available = variants.filter((variant) => variant.isAvailable !== false);
  const fixedPrices = available.flatMap((variant) => {
    if (variant.priceMode !== "FIXED" || variant.price == null) return [];
    const value = Number(variant.price);
    return Number.isFinite(value) && value > 0 ? [value] : [];
  });
  const hasRequest = available.some((variant) => variant.priceMode === "REQUEST");
  const mode: ProductPricingMode = fixedPrices.length && hasRequest ? "MIXED" : fixedPrices.length ? "FIXED" : "REQUEST";
  return { priceFrom: fixedPrices.length ? Math.min(...fixedPrices) : null, pricingMode: mode, hasRequestPrice: hasRequest };
}

export function publicVariantPrice(variant: PricingVariant): number | null {
  if (variant.priceMode !== "FIXED" || variant.price == null) return null;
  const value = Number(variant.price);
  return Number.isFinite(value) && value > 0 ? value : null;
}
