"use client";

import Link from "next/link";
import { SiteHeader } from "@/app/site-header";
import { SiteFooter } from "@/app/site-footer";
import { useEffect, useMemo, useState } from "react";

type Item = { variantId: string; productId: string; productName: string; variantName: string; sku: string | null; price: number; quantity: number };
const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

export default function Cart() {
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("store-cart") || "[]");
      if (Array.isArray(saved)) setItems(saved.filter((item): item is Item => Boolean(item && typeof item.variantId === "string" && typeof item.quantity === "number")));
    } catch { setItems([]); }
    setReady(true);
  }, []);
  const total = useMemo(() => items.reduce((sum, item) => sum + (Number(item.price) || 0) * item.quantity, 0), [items]);

  function save(next: Item[]) {
    setItems(next);
    localStorage.setItem("store-cart", JSON.stringify(next));
    window.dispatchEvent(new Event("store-cart-updated"));
  }

  return <div className="site-public">
    <SiteHeader />
    <main className="container cart-page">
      <div className="breadcrumbs simple-breadcrumbs"><Link href="/">Home</Link><span>/</span><span>Cart</span></div>
      <span className="eyebrow">YOUR ORDER</span><h1>Cart</h1>
      {!ready ? <div className="empty-state"><p>Loading the cart…</p></div> : !items.length ? <div className="empty-state"><h2>Your cart is empty</h2><p>Add equipment from the catalogue to send a request.</p><Link className="button" href="/catalog">Go to the catalogue</Link></div> : <div className="cart-layout">
        <section className="cart-items" aria-label="Items in the cart">
          {items.map((item) => <article className="cart-item" key={item.variantId}>
            <div className="cart-thumb">HS</div>
            <div className="cart-item-info"><h3>{item.productName}</h3><p>{item.variantName}{item.sku ? ` · ${item.sku}` : ""}</p><strong>{money(Number(item.price) || 0)}</strong></div>
            <div className="quantity-control" aria-label={`Quantity of ${item.variantName}`}>
              <button type="button" aria-label="Decrease quantity" onClick={() => save(items.map((current) => current.variantId === item.variantId ? { ...current, quantity: Math.max(1, current.quantity - 1) } : current))}>−</button>
              <span>{item.quantity}</span>
              <button type="button" aria-label="Increase quantity" onClick={() => save(items.map((current) => current.variantId === item.variantId ? { ...current, quantity: Math.min(99, current.quantity + 1) } : current))}>+</button>
            </div>
            <button type="button" className="remove-item" onClick={() => save(items.filter((current) => current.variantId !== item.variantId))} aria-label={`Remove ${item.variantName}`}>×</button>
          </article>)}
        </section>
        <aside className="cart-summary">
          <span className="eyebrow">REQUEST</span><h2>Estimated total</h2>
          <div className="cart-summary-total"><span>Cart total</span><strong>{money(total)}</strong></div>
          <p>The final price is calculated from the current prices when the request is sent.</p>
          <Link className="button checkout-link" href="/checkout">Checkout <span aria-hidden="true">↗</span></Link>
          <Link className="cart-continue" href="/catalog">Continue shopping</Link>
        </aside>
      </div>}
    </main>
    <SiteFooter />
  </div>;
}
