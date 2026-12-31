"use client";

import { useEffect, useState } from "react";
import { MAX_COMPARE_PRODUCTS, readCompareIds, writeCompareIds } from "@/lib/guest-product-state";

export function CompareButton({ productId, className = "", compact = false }: { productId: string; className?: string; compact?: boolean }) {
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [limitMessage, setLimitMessage] = useState("");
  useEffect(() => {
    const sync = () => setIds(readCompareIds());
    sync(); setReady(true);
    window.addEventListener("store-compare-updated", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("store-compare-updated", sync); window.removeEventListener("storage", sync); };
  }, []);
  const selected = ids.includes(productId);
  const full = !selected && ids.length >= MAX_COMPARE_PRODUCTS;
  function toggle() {
    if (full) { setLimitMessage("You can compare up to 4 products."); return; }
    const next = selected ? ids.filter((id) => id !== productId) : full ? ids : [...ids, productId];
    setLimitMessage(""); writeCompareIds(next); setIds(next);
  }
  return <span className="compare-button-wrap"><button type="button" className={`${className} compare-button${selected ? " is-selected" : ""}${full ? " is-limit-reached" : ""}`} onClick={toggle} disabled={!ready} aria-pressed={selected} aria-label={selected ? "Remove from comparison" : full ? "Compare product (limit of 4)" : "Compare product"} title={full ? "You can compare up to four products" : undefined}>{selected ? "In comparison" : full ? "Limit of 4" : compact ? "Compare" : "Compare"}</button>{limitMessage && <small className="compare-limit-message" role="status">{limitMessage}</small>}</span>;
}
