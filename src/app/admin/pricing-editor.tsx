"use client";

import { useState } from "react";

type Variant = { id: string; productName: string; name: string; sku: string | null; price: number | null; priceMode: "FIXED" | "REQUEST" };

export function PricingEditor({ variants }: { variants: Variant[] }) {
  const [modes, setModes] = useState<Record<string, "FIXED" | "REQUEST">>(() => Object.fromEntries(variants.map((variant) => [variant.id, variant.priceMode])));
  const [prices, setPrices] = useState<Record<string, string>>(() => Object.fromEntries(variants.map((variant) => [variant.id, variant.price == null ? "" : String(variant.price)])));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function save() {
    setBusy(true); setNotice(""); setError("");
    const updates = variants.flatMap((variant) => {
      const priceMode = modes[variant.id];
      const price = priceMode === "FIXED" ? Number(prices[variant.id]) : null;
      if (priceMode === variant.priceMode && price === variant.price) return [];
      return [{ id: variant.id, priceMode, price }];
    });
    if (updates.some((item) => item.priceMode === "FIXED" && (item.price == null || !Number.isFinite(item.price) || item.price <= 0))) {
      setError("A fixed price must be greater than zero. Leave the field empty for a price on request.");
      setBusy(false);
      return;
    }
    if (!updates.length) { setNotice("No changes"); setBusy(false); return; }
    try {
      const response = await fetch("/api/admin/prices", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ updates }) });
      const result = await response.json();
      if (!response.ok) setError(result.error || "Could not save the prices");
      else setNotice(`Changes saved: ${result.updated}. Refresh the page to see the new statuses.`);
    } catch { setError("Could not reach the server."); }
    finally { setBusy(false); }
  }

  function applyToFixed(transform: (price: number) => number) {
    setPrices((current) => Object.fromEntries(variants.map((variant) => {
      if (modes[variant.id] !== "FIXED") return [variant.id, current[variant.id]];
      const price = Number(current[variant.id]);
      return [variant.id, Number.isFinite(price) && price > 0 ? String(Math.round(transform(price))) : current[variant.id]];
    })));
  }

  return <section className="admin-card"><div className="admin-card-head"><div><h2>Prices and pricing modes</h2><p>Fixed prices are numbers. For versions without a list price, choose “Price on request”.</p></div><div className="price-tools">
    <button type="button" onClick={() => { const percent = Number(prompt("By what percentage should fixed prices change?")); if (Number.isFinite(percent)) applyToFixed((price) => price * (1 + percent / 100)); }}>Change by %</button>
    <button type="button" onClick={() => { const amount = Number(prompt("What amount should be added to fixed prices?")); if (Number.isFinite(amount)) applyToFixed((price) => price + amount); }}>Add amount</button>
    <button type="button" onClick={() => applyToFixed((price) => Math.ceil(price / 10) * 10)}>Round up to $10</button>
  </div></div>
    <div className="table-scroll"><table className="admin-table"><thead><tr><th>Product / variant</th><th>SKU</th><th>Pricing mode</th><th>Price, $</th></tr></thead><tbody>{variants.map((variant) => <tr key={variant.id}>
      <td><b>{variant.productName}</b><small>{variant.name}</small></td><td>{variant.sku || "—"}</td>
      <td><select aria-label={`Pricing mode of ${variant.name}`} value={modes[variant.id]} onChange={(event) => setModes((current) => ({ ...current, [variant.id]: event.target.value as "FIXED" | "REQUEST" }))}><option value="FIXED">Fixed price</option><option value="REQUEST">Price on request</option></select></td>
      <td>{modes[variant.id] === "REQUEST" ? <strong>Price on request</strong> : <input aria-label={`Price of ${variant.name}`} type="number" min="1" step="1" required value={prices[variant.id]} onChange={(event) => setPrices((current) => ({ ...current, [variant.id]: event.target.value }))}/>}</td>
    </tr>)}</tbody></table></div>
    <div className="admin-actions"><a href="/api/admin/export/prices" className="text-link">Export CSV ↓</a><button className="button" type="button" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
    {notice && <p className="notice" role="status">{notice}</p>}{error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
