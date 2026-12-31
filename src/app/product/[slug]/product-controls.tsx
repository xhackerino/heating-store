"use client";

import { useEffect, useState, type ReactNode } from "react";
import { formatPrice } from "@/lib/format";
import { specificationsForVariant, type VariantSpecSource } from "./variant-specifications";
import { CompareButton } from "@/app/compare-button";
import { addRecentlyViewed } from "@/lib/guest-product-state";
import { ConsultationDialog } from "./consultation-dialog";
import { getVariantSku } from "@/lib/variant-sku";
import { productCommercialFacts } from "@/lib/product-commercial-facts";

type Variant = {
  id: string;
  name: string;
  sku: string | null;
  priceMode: "FIXED" | "REQUEST";
  price: string | null;
  attributes: unknown;
};
type CartItem = { variantId: string; productId: string; productName: string; variantName: string; sku: string | null; price: number; quantity: number };
type OutdoorKey = "power" | "circuit" | "boiler" | "gasLine" | "zont";
const outdoorFields: Array<{ key: OutdoorKey; label: string }> = [
  { key: "power", label: "Power" }, { key: "circuit", label: "Circuits" },
  { key: "boiler", label: "Internal boiler" }, { key: "gasLine", label: "Gas line" }, { key: "zont", label: "Remote monitoring" },
];
function outdoorValue(variant: Variant, key: OutdoorKey): string {
  const attributes = variant.attributes && typeof variant.attributes === "object" ? variant.attributes as Record<string, unknown> : {};
  if (key === "power") return String(attributes.power ?? "");
  if (key === "circuit") return String(attributes.circuit ?? "");
  if (key === "boiler") return `${String(attributes.internalBoilerBrand ?? "")} ${String(attributes.internalBoilerModel ?? "")}`.trim();
  if (key === "gasLine") return String(attributes.gasLine ?? "");
  return attributes.dispatchControl === true || attributes.hasZont === true ? "Yes" : "No";
}

function OutdoorVariantSelector({ variants, selectedId, onSelect }: { variants: Variant[]; selectedId: string; onSelect: (id: string) => void }) {
  const initial = variants.find(({ id }) => id === selectedId) ?? variants[0];
  const [filters, setFilters] = useState<Record<OutdoorKey, string>>(() => Object.fromEntries(outdoorFields.map(({ key }) => [key, initial ? outdoorValue(initial, key) : ""])) as Record<OutdoorKey, string>);
  const matched = variants.filter((variant) => outdoorFields.every(({ key }) => !filters[key] || outdoorValue(variant, key) === filters[key]));
  const selected = variants.find(({ id }) => id === selectedId) ?? matched[0] ?? variants[0];
  function change(key: OutdoorKey, value: string) {
    const currentIndex = outdoorFields.findIndex((field) => field.key === key);
    const before = outdoorFields.slice(0, currentIndex).map(({ key: field }) => field);
    const candidates = variants.filter((variant) => before.every((field) => !filters[field] || outdoorValue(variant, field) === filters[field]) && outdoorValue(variant, key) === value);
    const next = candidates.find(({ id }) => id === selectedId) ?? candidates[0];
    if (next) { onSelect(next.id); setFilters(Object.fromEntries(outdoorFields.map(({ key: field }) => [field, outdoorValue(next, field)])) as Record<OutdoorKey, string>); }
    else setFilters({ ...filters, [key]: value });
  }
  return <div className="outdoor-variant-fields">{outdoorFields.map(({ key, label }) => {
    const fieldIndex = outdoorFields.findIndex((field) => field.key === key);
    const previousFields = outdoorFields.slice(0, fieldIndex).map(({ key: field }) => field);
    const contextVariants = variants.filter((variant) => previousFields.every((field) => !filters[field] || outdoorValue(variant, field) === filters[field]));
    const options = [...new Set(contextVariants.map((variant) => outdoorValue(variant, key)).filter(Boolean))];
    return <label className="variant-label" key={key}>{label}<select value={selected ? outdoorValue(selected, key) : filters[key]} onChange={(event) => change(key, event.target.value)} aria-label={label}>
      {options.map((value) => <option value={value} key={value}>{key === "power" ? `${value} kW` : value}</option>)}
    </select></label>;
  })}<p className="variant-selection-name">{selected?.name}</p></div>;
}

function readCart(): CartItem[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem("store-cart") || "[]");
    return Array.isArray(value) ? value.filter((item): item is CartItem => Boolean(item && typeof item.variantId === "string" && typeof item.quantity === "number")) : [];
  } catch { return []; }
}

export function ProductControls({ productId, productSlug, productName, heading, categoryName, shortDescription, gallery, variants, specifications, feedbackTimingToken, showSpecifications = true }: { productId: string; productSlug: string; productName: string; heading?: string; categoryName: string; shortDescription: string | null; gallery: ReactNode; variants: Variant[]; specifications: VariantSpecSource[]; feedbackTimingToken: string; showSpecifications?: boolean }) {
  const [selectedId, setSelectedId] = useState(variants[0]?.id ?? "");
  const [added, setAdded] = useState(false);
  const selected = variants.find((variant) => variant.id === selectedId) ?? variants[0];
  const price = selected?.priceMode === "FIXED" && selected.price !== null ? Number(selected.price) : 0;
  const hasPrice = selected?.priceMode === "FIXED" && Number.isFinite(price) && price > 0;
  const requestPrice = selected?.priceMode === "REQUEST";
  const selectedSku = selected ? getVariantSku(selected.sku, selected.attributes) : null;
  const isOutdoor = variants.some((variant) => {
    const attributes = variant.attributes && typeof variant.attributes === "object" ? variant.attributes as Record<string, unknown> : {};
    return attributes.configurationType === "outdoor-boiler-s";
  });
  const visibleSpecifications = specificationsForVariant(specifications, variants, selected);
  const commercialFacts = productCommercialFacts(categoryName, specifications, variants);

  useEffect(() => {
    if (!added) return;
    const timeout = window.setTimeout(() => setAdded(false), 1800);
    return () => window.clearTimeout(timeout);
  }, [added]);

  useEffect(() => { addRecentlyViewed(productSlug); }, [productSlug]);

  function addToCart() {
    if (!selected || !hasPrice) return;
    const items = readCart();
    const current = items.find((item) => item.variantId === selected.id);
    const next = current
      ? items.map((item) => item.variantId === selected.id ? { ...item, quantity: item.quantity + 1 } : item)
      : [...items, { variantId: selected.id, productId, productName, variantName: selected.name, sku: getVariantSku(selected.sku, selected.attributes), price, quantity: 1 }];
    localStorage.setItem("store-cart", JSON.stringify(next));
    window.dispatchEvent(new Event("store-cart-updated"));
    setAdded(true);
  }

  return <>
  <div className="product-detail">
    <div className="product-visual-column">{gallery}</div>
    <section className="detail-info" aria-labelledby="product-title">
      <span className="eyebrow">{categoryName.toUpperCase()}</span>
      <h1 id="product-title">{(heading ?? productName).replace(/(\d)-(?=\d)/g, "$1\u2011")}</h1>
      {shortDescription && <p className="detail-lead">{shortDescription}</p>}
      {commercialFacts.length > 0 && <section className="product-commercial-summary" aria-label="At a glance"><h2>At a glance</h2><dl>{commercialFacts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl></section>}
      <div className="purchase-panel">
    {isOutdoor && variants.length > 1 ? <OutdoorVariantSelector variants={variants} selectedId={selected?.id ?? ""} onSelect={(id) => { setSelectedId(id); setAdded(false); }}/> : variants.length > 1 ? <label className="variant-label" htmlFor="product-variant">Version
      <select id="product-variant" value={selected?.id ?? ""} onChange={(event) => { setSelectedId(event.target.value); setAdded(false); }}>
        {variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name}</option>)}
      </select>
    </label> : variants.length === 1 ? <div className="single-variant"><span>Version</span><strong>{variants[0].name}</strong></div> : <p className="no-variant">No variants are available now. Send a request to ask about availability.</p>}
    <div className="purchase-meta">
      <div className="purchase-price-block"><span>Price</span><strong className="detail-price">{requestPrice ? "Price on request" : selected && hasPrice ? formatPrice(price) : "On request"}</strong></div>
      {selectedSku && <div className="purchase-sku"><span>SKU</span><strong>{selectedSku}</strong></div>}
    </div>
    <div className="detail-actions">
      {requestPrice ? <><ConsultationDialog productName={productName} productSlug={productSlug} variantId={selected?.id ?? null} variantName={selected?.name} requestMode feedbackTimingToken={feedbackTimingToken}/><button type="button" className="product-consult-link" onClick={() => window.dispatchEvent(new Event("open-product-consult"))}>Ask a question</button></> : <button className="button purchase-button" type="button" disabled={!selected || !hasPrice} onClick={addToCart}>{added ? "Added to cart ✓" : selected && hasPrice ? "Add to cart" : "Ask for the price"}<span aria-hidden="true">↗</span></button>}
      <CompareButton productId={productId} />
      {!requestPrice && <ConsultationDialog productName={productName} productSlug={productSlug} variantId={selected?.id ?? null} variantName={selected?.name} feedbackTimingToken={feedbackTimingToken}/>}
    </div>
    <p className="stock-note">{requestPrice ? "The price depends on the configuration. A manager will calculate it for you." : "A manager will confirm availability and delivery time"}</p>
      </div>
    </section>
  </div>
  {showSpecifications && <section className="selected-specifications" aria-live="polite" aria-atomic="true">
    <div className="selected-specifications-head"><span className="eyebrow">MODEL PARAMETERS</span><h2>Specifications</h2><p>Values for the chosen version: <strong>{selected?.name ?? "not selected"}</strong></p></div>
    {visibleSpecifications.length ? <div className="spec-table-wrap"><table className="spec-table"><tbody>
      {visibleSpecifications.map((specification) => <tr key={specification.id}><th scope="row">{specification.name}</th><td>{specification.value}{specification.unit ? <span className="spec-unit"> {specification.unit}</span> : null}</td></tr>)}
    </tbody></table></div> : <p className="muted">Specifications for this version are being confirmed.</p>}
  </section>}
  {selected && (hasPrice || requestPrice) && <div className="mobile-product-bar" aria-label="Buy the selected variant">
    <div><span>Price of the selected variant</span><strong aria-live="polite">{requestPrice ? "Price on request" : formatPrice(price)}</strong></div>
    {requestPrice ? <button className="button" type="button" onClick={() => window.dispatchEvent(new Event("open-product-consult"))}>Get a quote</button> : <button className="button" type="button" onClick={addToCart}>{added ? "Added ✓" : "Add to cart"}</button>}
  </div>}
  </>;
}
