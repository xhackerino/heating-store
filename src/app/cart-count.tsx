"use client";

import { useEffect, useState } from "react";

function getCount() {
  try {
    const items: unknown = JSON.parse(localStorage.getItem("store-cart") || "[]");
    if (!Array.isArray(items)) return 0;
    return items.reduce((total, item) => total + (typeof item?.quantity === "number" ? item.quantity : 0), 0);
  } catch { return 0; }
}

export function CartCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const refresh = () => setCount(getCount());
    refresh();
    window.addEventListener("store-cart-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("store-cart-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  if (count === 0) return null;
  return <span className="cart-count" data-cart-count>{count}</span>;
}
