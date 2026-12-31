export function getVariantSku(sku: string | null | undefined, attributes: unknown) {
  if (sku) return sku;
  if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) return null;
  const legacySku = (attributes as Record<string, unknown>).legacySku;
  return typeof legacySku === "string" && legacySku ? legacySku : null;
}
