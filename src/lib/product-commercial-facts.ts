import { specificationsForVariant, type VariantSpecSource, type VariantSource } from "@/app/product/[slug]/variant-specifications";

export type ProductCommercialFact = { label: string; value: string };

function powerBounds(value: string) {
  const normalized = value.replace(/,/g, ".").trim();
  const range = normalized.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)$/i);
  if (range) return [Number(range[1]), Number(range[2])] as const;
  const single = normalized.match(/^(\d+(?:\.\d+)?)$/);
  if (single) return [Number(single[1]), Number(single[1])] as const;
  return null;
}

function categoryFuel(categoryName: string) {
  if (/pellet/i.test(categoryName)) return "Pellets";
  if (/wood/i.test(categoryName)) return "Wood";
  if (/gas/i.test(categoryName)) return "Gas";
  return null;
}

export function productCommercialFacts(
  categoryName: string,
  specifications: VariantSpecSource[],
  variants: VariantSource[],
): ProductCommercialFact[] {
  if (!variants.length) return [];
  const resolved = variants.map((variant) => specificationsForVariant(specifications, variants, variant));
  const facts: ProductCommercialFact[] = [];

  const purposeValues = resolved.map((rows) => rows.find((row) => /^purpose$/i.test(row.name.trim()))?.value.trim() ?? "");
  if (purposeValues.every(Boolean) && new Set(purposeValues).size === 1) facts.push({ label: "Purpose", value: purposeValues[0] });

  const fuelValues = resolved.map((rows) => rows.find((row) => /^fuel(?: type)?$/i.test(row.name.trim()))?.value.trim() ?? "");
  const explicitFuel = fuelValues.every(Boolean) && new Set(fuelValues).size === 1 ? fuelValues[0] : null;
  const fuel = explicitFuel || categoryFuel(categoryName);
  if (fuel) facts.push({ label: "Fuel", value: fuel });

  const powerValues = resolved.map((rows) => rows.find((row) => /power/i.test(row.name) && /kw/i.test(row.unit ?? ""))?.value ?? "");
  if (powerValues.every(Boolean)) {
    const bounds = powerValues.map(powerBounds);
    if (bounds.every((bound): bound is readonly [number, number] => bound !== null)) {
      const min = Math.min(...bounds.map((bound) => Math.min(bound[0], bound[1])));
      const max = Math.max(...bounds.map((bound) => Math.max(bound[0], bound[1])));
      const format = (value: number) => String(value);
      facts.push({ label: "Power", value: `${format(min)}–${format(max)} kW` });
    }
  }

  return facts;
}
