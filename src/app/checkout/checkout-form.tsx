"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type CartLineInput = { variantId: string; quantity: number };
type QuoteLine = { variantId: string; productName: string; variantName: string; sku: string | null; quantity: number; price: number; lineTotal: number };
type CartEntry = CartLineInput & { productId: string; productName: string; variantName: string; sku: string | null; price: number };
type FieldErrors = Record<string, string>;
const money = (amount: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(amount);

function readCart(): CartEntry[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("store-cart") || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item): item is CartEntry => Boolean(item && typeof item.variantId === "string" && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 99));
  } catch { return []; }
}

export function CheckoutForm() {
  const router = useRouter();
  const busyRef = useRef(false);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [quote, setQuote] = useState<QuoteLine[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [priceChanged, setPriceChanged] = useState(false);
  const isUnavailable = Boolean(error && !quote.length && cart.length);

  useEffect(() => {
    const entries = readCart();
    setCart(entries);
    if (!entries.length) {
      setLoading(false);
      return;
    }
    fetch("/api/orders/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: entries.map(({ variantId, quantity, price }) => ({ variantId, quantity, ...(Number.isFinite(Number(price)) && Number(price) >= 0 ? { previousPrice: Number(price) } : {}) })) }),
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not check the cart");
      setQuote(result.items as QuoteLine[]);
      setTotal(Number(result.total) || 0);
      setPriceChanged(Boolean(result.priceChanged));
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "Could not check the cart");
    }).finally(() => setLoading(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || loading || !quote.length || isUnavailable) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const fingerprint = quote.map((item) => item.variantId + ":" + item.quantity).sort().join("|");
    let idempotencyKey: string;
    try {
      const saved = JSON.parse(sessionStorage.getItem("store-checkout-attempt") || "null") as { fingerprint?: string; key?: string } | null;
      idempotencyKey = saved?.fingerprint === fingerprint && saved.key ? saved.key : crypto.randomUUID();
      sessionStorage.setItem("store-checkout-attempt", JSON.stringify({ fingerprint, key: idempotencyKey }));
    } catch {
      idempotencyKey = crypto.randomUUID();
    }

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: form.get("customerName"),
          phone: form.get("phone"),
          email: form.get("email"),
          deliveryAddress: form.get("deliveryAddress"),
          comment: form.get("comment"),
          consent: form.get("consent") === "on",
          website: form.get("website"),
          idempotencyKey,
          items: quote.map(({ variantId, quantity, price }) => ({ variantId, quantity, expectedPrice: price })),
        }),
      });
      const result = await response.json() as { orderNumber?: string; accessKey?: string; error?: string; kind?: string; fieldErrors?: FieldErrors };
      if (!response.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        if (result.kind === "price_changed") {
          setError(result.error || "A price has changed. Check the new total before sending.");
          try {
            const quoteResponse = await fetch("/api/orders/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: cart.map(({ variantId, quantity, price }) => ({ variantId, quantity, ...(Number.isFinite(Number(price)) && Number(price) >= 0 ? { previousPrice: Number(price) } : {}) })) }) });
            const updated = await quoteResponse.json();
            if (quoteResponse.ok) { setQuote(updated.items as QuoteLine[]); setTotal(Number(updated.total) || 0); setPriceChanged(true); }
          } catch { /* Keep the existing quote and show the price-change message. */ }
          busyRef.current = false;
          setBusy(false);
          return;
        }
        throw new Error(result.error || "Could not place the order. Check the highlighted fields.");
      }
      localStorage.setItem("store-cart", "[]");
      window.dispatchEvent(new Event("store-cart-updated"));
      sessionStorage.removeItem("store-checkout-attempt");
      router.replace(`/order/success/${result.orderNumber}?key=${result.accessKey}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not place the order");
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (loading) return <div className="checkout-loading" role="status">Checking the cart…</div>;
  if (!cart.length) return <section className="checkout-empty"><h2>Your cart is empty</h2><p>Add the equipment you need from the catalogue.</p><Link className="button" href="/catalog">Go to the catalogue</Link></section>;

  return <div className="checkout-layout">
    <form className="checkout-customer-form" id="checkout-form" onSubmit={submit}>
      <section className="checkout-form-section" onChange={() => { if (Object.keys(fieldErrors).length) setFieldErrors({}); }}>
        <span className="eyebrow">CONTACTS</span><h2>Contact details</h2>
        <label>Full name *<input name="customerName" required minLength={2} maxLength={120} autoComplete="name" placeholder="How should we address you?" aria-invalid={Boolean(fieldErrors.customerName)}/>{fieldErrors.customerName && <small className="field-error">{fieldErrors.customerName}</small>}</label>
        <div className="checkout-field-row">
          <label>Phone *<input name="phone" type="tel" required minLength={10} maxLength={40} autoComplete="tel" placeholder="+1 (___) ___-____" aria-invalid={Boolean(fieldErrors.phone)}/>{fieldErrors.phone && <small className="field-error">{fieldErrors.phone}</small>}</label>
          <label>Email *<input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="name@example.com" aria-invalid={Boolean(fieldErrors.email)}/>{fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}</label>
        </div>
      </section>
      <section className="checkout-form-section">
        <span className="eyebrow">DELIVERY</span><h2>Address</h2>
        <label>Delivery address *<textarea name="deliveryAddress" required minLength={5} maxLength={400} autoComplete="street-address" rows={3} placeholder="City, street and building, or “pickup”" aria-invalid={Boolean(fieldErrors.deliveryAddress)}/>{fieldErrors.deliveryAddress && <small className="field-error">{fieldErrors.deliveryAddress}</small>}</label>
        <label>Comment <span className="optional-label">optional</span><textarea name="comment" maxLength={2000} rows={3} placeholder="For example: delivery needed, best time to call"/></label>
        <label className="consent-field"><input type="checkbox" name="consent" required aria-invalid={Boolean(fieldErrors.consent)}/><span>I agree to the processing of my personal data. <Link href="/privacy" target="_blank" rel="noopener noreferrer">Privacy policy</Link></span></label>
        {fieldErrors.consent && <small className="field-error">{fieldErrors.consent}</small>}
        <label className="checkout-honeypot" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off"/></label>
      </section>
    </form>
    <aside className="checkout-order-summary" aria-label="Order items">
      <span className="eyebrow">REQUEST</span><h2>Your order</h2>
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <div className="checkout-lines">{quote.length ? quote.map((item) => <article className="checkout-line" key={item.variantId}>
        <div className="checkout-line-heading"><strong>{item.productName}</strong><span>{item.variantName}</span></div>
        {item.sku && <small>SKU: {item.sku}</small>}
        <div className="checkout-line-total"><span>{item.quantity} × {money(item.price)}</span><strong>{money(item.lineTotal)}</strong></div>
      </article>) : <p className="muted">Could not get the current prices. Return to the cart and refresh the items.</p>}</div>
      {priceChanged && <p className="notice" role="status">A price has changed. We recalculated the cart.</p>}
      {isUnavailable && <p className="muted">This item cannot be ordered at its current price. <Link href="/contacts">Contact a manager</Link>.</p>}
      <div className="checkout-grand-total"><span>Request total</span><strong>{money(total)}</strong></div>
      <button className="button checkout-submit" type="submit" form="checkout-form" disabled={busy || !quote.length || isUnavailable}>{busy ? "Sending the request…" : "Checkout"}<span aria-hidden="true">↗</span></button>
      <p className="checkout-manager-note">After you send the request, a manager will contact you, confirm the order and agree on delivery or pickup.</p>
      <Link className="checkout-back" href="/cart">Back to the cart</Link>
    </aside>
  </div>;
}
