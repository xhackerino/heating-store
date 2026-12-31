import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { OUTDOOR_CATEGORY_SLUG, OUTDOOR_PRODUCT_SLUG } from "@/lib/product-routing";
import { buildPublicUrl } from "@/lib/public-url";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.SITE_INDEXING_ENABLED !== "true") return [];
  const [products, outdoor] = await Promise.all([
    db.product.findMany({ where: { isPublished: true, slug: { not: OUTDOOR_PRODUCT_SLUG } }, select: { slug: true, updatedAt: true } }),
    db.product.findUnique({ where: { slug: OUTDOOR_PRODUCT_SLUG }, select: { isPublished: true, updatedAt: true } }),
  ]);
  return [
    ...["/", "/catalog", "/about", "/delivery", "/payment", "/warranty", "/contacts", "/privacy"].map((path) => ({ url: buildPublicUrl(path).toString(), changeFrequency: "weekly" as const, priority: path === "/" ? 1 : 0.7 })),
    ...(outdoor?.isPublished ? [{ url: buildPublicUrl("/gas").toString(), lastModified: outdoor.updatedAt, changeFrequency: "weekly" as const, priority: 0.95 }] : []),
    ...products.map(p => ({ url: buildPublicUrl(`/product/${p.slug}`).toString(), lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
