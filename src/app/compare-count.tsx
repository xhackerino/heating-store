"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readCompareIds } from "@/lib/guest-product-state";

export function CompareCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const sync = () => setCount(readCompareIds().length);
    sync(); window.addEventListener("store-compare-updated", sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener("store-compare-updated", sync); window.removeEventListener("storage", sync); };
  }, []);
  return <Link className="header-compare-link" href="/compare" aria-label={`Product comparison${count ? `, ${count}` : ""}`}>Comparison{count > 0 && <span>{count}</span>}</Link>;
}
