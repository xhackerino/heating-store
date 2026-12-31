"use client";

import { useState } from "react";
import { publicImageUrl } from "@/lib/image-url";

export function ProductImage({ url, alt }: { url: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  return <span className="store-product-card-media">
    {url && !failed ? <img src={publicImageUrl(url)} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)}/> : <span className="product-image-placeholder" aria-label="Product image unavailable"><span aria-hidden="true">Heating Store</span><small>Photo coming soon</small></span>}
  </span>;
}
