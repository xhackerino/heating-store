export type PublicProductCardData = {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  imageUrl: string | null;
  imageAlt: string | null;
  priceFrom: number | null;
  pricingMode: "FIXED" | "REQUEST" | "MIXED";
  isAvailable: boolean;
  hasMultipleVariants: boolean;
  variantSummary: string[];
  comparisonVariantName: string | null;
  specifications: { name: string; value: string; unit: string | null }[];
};
