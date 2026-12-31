import type { MetadataRoute } from "next";
import { buildPublicUrl } from "@/lib/public-url";
export default function robots(): MetadataRoute.Robots {
  const indexing = process.env.SITE_INDEXING_ENABLED === "true";
  return { rules: [{ userAgent: "*", ...(indexing ? { allow: "/", disallow: ["/admin", "/cart", "/checkout", "/order/"] } : { disallow: "/" }) }], sitemap: buildPublicUrl("/sitemap.xml").toString() };
}
