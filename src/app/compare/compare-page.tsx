"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { readCompareIds, writeCompareIds } from "@/lib/guest-product-state";
import type { PublicProductCardData } from "./route-helpers";
import { formatPrice } from "@/lib/format";
import { publicProductPath } from "@/lib/product-routing";

type ComparedProduct = PublicProductCardData;

export function ComparePage() {
  const [ids, setIds] = useState<string[]>([]);
  const [products, setProducts] = useState<ComparedProduct[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const sync = useCallback(() => setIds(readCompareIds()), []);

  useEffect(() => {
    sync(); setReady(true);
    window.addEventListener("store-compare-updated", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("store-compare-updated", sync); window.removeEventListener("storage", sync); };
  }, [sync]);

  useEffect(() => {
    if (!ready) return;
    if (!ids.length) { setProducts([]); setLoading(false); setError(false); return; }
    const controller = new AbortController();
    setLoading(true); setError(false);
    const params = new URLSearchParams(); ids.forEach((id) => params.append("id", id));
    fetch(`/api/products/lookup?${params}`, { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error("lookup failed"); return response.json() as Promise<{ products: ComparedProduct[] }>; })
      .then((result) => { setProducts(result.products); setLoading(false); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) { setError(true); setLoading(false); } });
    return () => controller.abort();
  }, [ids, ready]);

  const rows = useMemo(() => {
    const byKey = new Map<string, { name: string; values: Array<string | null> }>();
    products.forEach((product, productIndex) => product.specifications.forEach((spec) => {
      const key = `${spec.name.trim().toLocaleLowerCase("en-US")}::${(spec.unit ?? "").trim().toLocaleLowerCase("en-US")}`;
      if (!byKey.has(key)) byKey.set(key, { name: `${spec.name}${spec.unit ? `, ${spec.unit}` : ""}`, values: Array(products.length).fill(null) });
      const row = byKey.get(key)!;
      row.values[productIndex] = spec.value.trim() || null;
    }));
    return [...byKey.values()].map((row) => ({ ...row, different: new Set(row.values.filter(Boolean)).size > 1 }));
  }, [products]);
  const hasMixedCategories = new Set(products.map((product) => product.categoryName)).size > 1;

  function remove(id: string) {
    const next = ids.filter((current) => current !== id);
    writeCompareIds(next); setIds(next);
  }

  return <main className="compare-page info-container">
    <header className="compare-heading"><div><span className="eyebrow">SELECTED MODELS</span><h1>Product comparison</h1><p>Specifications are shown for the lowest-priced variant of each model.</p></div>
      {ids.length > 0 && <button className="button button-secondary compare-clear" type="button" onClick={() => { writeCompareIds([]); setIds([]); }}>Clear comparison</button>}
    </header>
    {!ready || loading ? <div className="compare-empty"><p>Loading the comparison…</p></div> : error ? <div className="compare-empty" role="alert"><h2>Could not load the comparison</h2><p>Check your connection and try again.</p><button className="button" onClick={() => setIds([...ids])}>Try again</button></div> : !products.length ? <div className="compare-empty"><h2>Nothing to compare yet</h2><p>Add models from the catalogue or a product page. You can choose up to four products.</p><Link className="button" href="/catalog">Go to the catalogue <span aria-hidden="true">↗</span></Link></div> : <>
      {hasMixedCategories && <p className="compare-category-note" role="status">These products belong to different categories, so some specifications may not match.</p>}
      <div className="compare-table-scroll" role="region" aria-label="Product comparison table" tabIndex={0}>
        <table className="compare-table"><thead><tr><th scope="col">Parameter</th>{products.map((product) => <th scope="col" key={product.id}>
          <div className="compare-product-head"><Link href={publicProductPath(product.slug)}><span className="compare-product-image">{product.imageUrl ? <><img src={product.imageUrl.startsWith("/") ? product.imageUrl : `/${product.imageUrl}`} alt="" onError={(event) => { event.currentTarget.hidden = true; }}/><span className="compare-image-fallback">HS</span></> : <span className="compare-image-fallback is-visible">HS</span>}</span><strong>{product.name}</strong></Link>
            <button type="button" aria-label={`Remove ${product.name} from comparison`} onClick={() => remove(product.id)}>Remove</button>
          </div>
        </th>)}</tr></thead><tbody>
          <tr><th scope="row">Price</th>{products.map((product) => <td key={product.id}>{product.pricingMode === "REQUEST" || product.priceFrom == null ? "Price on request" : `from ${formatPrice(product.priceFrom)}${product.pricingMode === "MIXED" ? " · some versions on request" : ""}`}</td>)}</tr>
          <tr><th scope="row">Availability</th>{products.map((product) => <td key={product.id}>{product.isAvailable ? "Variants available" : "Ask about availability"}</td>)}</tr>
          <tr><th scope="row">Compared variant</th>{products.map((product) => <td key={product.id}>{product.comparisonVariantName ?? "—"}</td>)}</tr>
          {rows.map((row) => <tr className={row.different ? "compare-row-different" : ""} key={row.name}><th scope="row">{row.name}</th>{products.map((product, index) => <td key={product.id}>{row.values[index] ?? "—"}</td>)}</tr>)}
          <tr><th scope="row">Product page</th>{products.map((product) => <td key={product.id}><Link className="button compare-product-cta" href={publicProductPath(product.slug)}>{product.pricingMode === "REQUEST" ? "Get a quote" : "Learn more"}</Link></td>)}</tr>
        </tbody></table>
      </div>
      <p className="compare-note">Prices and specifications come from the catalogue. Open a product page to check the chosen version.</p>
    </>}
  </main>;
}
