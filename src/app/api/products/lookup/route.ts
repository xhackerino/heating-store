import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { specificationsForVariant } from "@/app/product/[slug]/variant-specifications";
import { summarizePricing } from "@/lib/pricing";
import { getPreferredProductImage } from "@/lib/product-card-image";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const ids = [...new Set(url.searchParams.getAll("id").filter((value) => value.length <= 64))].slice(0, 8);
  const slugs = [...new Set(url.searchParams.getAll("slug").filter((value) => /^[a-z0-9-]{1,180}$/i.test(value)))].slice(0, 8);
  if (!ids.length && !slugs.length) return NextResponse.json({ products: [] });
  const products = await db.product.findMany({
    where: { isPublished: true, OR: [{ id: { in: ids } }, { slug: { in: slugs } }] },
    select: {
      id: true, slug: true, name: true, category: { select: { name: true } },
      images: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
      specifications: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true, value: true, unit: true, sortOrder: true } },
      variants: { where: { isAvailable: true }, orderBy: [{ sortOrder: "asc" }], select: { id: true, name: true, price: true, priceMode: true, attributes: true, sortOrder: true } },
    },
  });
  const normalized = products.map((product) => {
    const image = getPreferredProductImage(product);
    const pricing = summarizePricing(product.variants);
    const comparisonVariant = [...product.variants].sort((a, b) => {
      const aPrice = a.priceMode === "FIXED" && a.price != null ? Number(a.price) : Number.POSITIVE_INFINITY;
      const bPrice = b.priceMode === "FIXED" && b.price != null ? Number(b.price) : Number.POSITIVE_INFINITY;
      return aPrice - bPrice || a.sortOrder - b.sortOrder;
    })[0];
    const displaySpecs = comparisonVariant ? specificationsForVariant(product.specifications, product.variants, comparisonVariant) : [];
    return {
      id: product.id, slug: product.slug, name: product.name, categoryName: product.category.name,
      imageUrl: image?.url ?? null, imageAlt: image?.alt ?? null,
      priceFrom: pricing.priceFrom, pricingMode: pricing.pricingMode, hasRequestPrice: pricing.hasRequestPrice, isAvailable: product.variants.length > 0,
      variantSummary: [...new Set(product.variants.map((variant) => {
        const attributes = variant.attributes && typeof variant.attributes === "object" && !Array.isArray(variant.attributes) ? variant.attributes as Record<string, unknown> : {};
        if (typeof attributes.power === "number") return `${attributes.power} kW`;
        return variant.name.match(/(\d+(?:[.,]\d+)?\s*[A-Za-z]?)\s*$/)?.[1]?.replace(/\s+/g, "") ?? variant.name;
      }))],
      hasMultipleVariants: product.variants.length > 1,
      comparisonVariantName: comparisonVariant?.name ?? null,
      specifications: displaySpecs.map(({ name, value, unit }) => ({
        name,
        value: ["", "/", "-", "—"].includes(value.trim()) ? "" : value,
        unit,
      })),
    };
  });
  const order = [...ids, ...slugs];
  normalized.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id) || order.indexOf(a.slug) - order.indexOf(b.slug));
  return NextResponse.json({ products: normalized });
}
