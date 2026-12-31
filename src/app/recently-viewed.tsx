"use client";

import { useEffect, useState } from "react";
import { readRecentlyViewed } from "@/lib/guest-product-state";
import { ProductCard, type ProductCardData } from "./product-card";

export function RecentlyViewed({ currentSlug }: { currentSlug: string }) {
  const [products, setProducts] = useState<ProductCardData[]>([]);
  useEffect(() => {
    const slugs = readRecentlyViewed().filter((slug) => slug !== currentSlug).slice(0, 4);
    if (!slugs.length) return;
    const params = new URLSearchParams(); slugs.forEach((slug) => params.append("slug", slug));
    const controller = new AbortController();
    fetch(`/api/products/lookup?${params}`, { signal: controller.signal }).then((response) => response.ok ? response.json() as Promise<{ products: ProductCardData[] }> : Promise.reject()).then((result) => setProducts(result.products)).catch(() => {});
    return () => controller.abort();
  }, [currentSlug]);
  if (!products.length) return null;
  return <section className="product-recommendation-section" aria-labelledby="recently-viewed-title"><div className="section-heading"><div><span className="eyebrow">VIEWING HISTORY</span><h2 id="recently-viewed-title">Recently viewed</h2></div></div><div className="store-product-grid">{products.map((product) => <ProductCard key={product.id} product={product}/>)}</div></section>;
}
