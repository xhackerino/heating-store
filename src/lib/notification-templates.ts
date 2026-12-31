type FeedbackEmailInput = {
  name: string;
  phone: string | null;
  email: string | null;
  message: string;
  source: string | null;
  type: string;
  productContext: string | null;
  date: Date;
};

type OrderEmailInput = {
  number: string;
  date: Date;
  customerName: string;
  phone: string;
  email: string;
  address: string | null;
  fulfillmentMethod: string;
  comment: string | null;
  items: Array<{ productName: string; variantName: string; sku: string | null; quantity: number; unitPrice: string; lineTotal: string }>;
  total: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function dateLabel(date: Date) {
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
}

function field(label: string, value: string) {
  return `<tr><th align="left" style="padding:7px 12px 7px 0;color:#666;font-weight:400;vertical-align:top">${escapeHtml(label)}</th><td style="padding:7px 0;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`;
}

export function formatFeedbackEmail(input: FeedbackEmailInput) {
  const text = ["NEW MESSAGE FROM THE SITE", "", `Type: ${input.type}`, `Name: ${input.name}`, `Phone: ${input.phone || "—"}`, `Email: ${input.email || "—"}`, "", "Customer message:", "----------------------------------------", input.message, "----------------------------------------", input.source ? `Source: ${input.source}` : null, input.date ? `Date: ${dateLabel(input.date)}` : null, input.productContext ? `\nProduct and variant:\n${input.productContext}` : null].filter((line) => line !== null).join("\n");
  const html = `<div style="font:15px/1.55 Arial,sans-serif;color:#222;max-width:680px"><h1 style="font-size:20px;margin:0 0 18px">New message from the site</h1><table style="border-collapse:collapse;margin-bottom:18px">${field("Type", input.type)}${field("Name", input.name)}${field("Phone", input.phone || "—")}${field("Email", input.email || "—")}${input.source ? field("Source", input.source) : ""}${field("Date", dateLabel(input.date))}</table>${input.productContext ? `<section style="padding:12px 14px;background:#f3f4f5;margin-bottom:18px"><strong>Product and variant</strong><p style="margin:8px 0 0;white-space:pre-wrap">${escapeHtml(input.productContext)}</p></section>` : ""}<section style="padding:14px 16px;background:#f7f7f7;border-left:3px solid #e7792d"><strong>Customer message</strong><div style="margin-top:10px;white-space:pre-wrap">${escapeHtml(input.message)}</div></section></div>`;
  return { text, html };
}

export function formatOrderEmail(input: OrderEmailInput) {
  const textItems = input.items.map((item, index) => `${index + 1}. ${item.productName}\n   Variant: ${item.variantName}${item.sku ? `\n   SKU: ${item.sku}` : ""}\n   Quantity: ${item.quantity}\n   Unit price: $${item.unitPrice}\n   Line total: $${item.lineTotal}`).join("\n\n");
  const text = ["NEW ORDER REQUEST", "", `Order number: ${input.number}`, `Date: ${dateLabel(input.date)}`, `Name: ${input.customerName}`, `Phone: ${input.phone}`, `Email: ${input.email || "—"}`, `Address / pickup: ${input.address || "—"}`, `Delivery method: ${input.fulfillmentMethod || "—"}`, "", "ORDER ITEMS", textItems, "", "Customer comment:", "----------------------------------------", input.comment || "—", "----------------------------------------", "", `TOTAL: $${input.total}`].join("\n");
  const rows = input.items.map((item) => `<tr><td style="padding:9px;border-bottom:1px solid #ddd">${escapeHtml(item.productName)}<br><span style="color:#666">${escapeHtml(item.variantName)}${item.sku ? ` · ${escapeHtml(item.sku)}` : ""}</span></td><td align="center" style="padding:9px;border-bottom:1px solid #ddd">${item.quantity}</td><td align="right" style="padding:9px;border-bottom:1px solid #ddd">$${escapeHtml(item.unitPrice)}</td><td align="right" style="padding:9px;border-bottom:1px solid #ddd">$${escapeHtml(item.lineTotal)}</td></tr>`).join("");
  const html = `<div style="font:15px/1.5 Arial,sans-serif;color:#222;max-width:760px"><h1 style="font-size:20px;margin:0 0 16px">New order request</h1><table style="border-collapse:collapse;margin-bottom:20px">${field("Order number", input.number)}${field("Date", dateLabel(input.date))}${field("Name", input.customerName)}${field("Phone", input.phone)}${field("Email", input.email || "—")}${field("Address / pickup", input.address || "—")}${field("Delivery method", input.fulfillmentMethod || "—")}</table><h2 style="font-size:16px">Order items</h2><table style="width:100%;border-collapse:collapse"><thead><tr style="background:#f3f4f5"><th align="left" style="padding:9px">Product / variant</th><th style="padding:9px">Qty</th><th align="right" style="padding:9px">Price</th><th align="right" style="padding:9px">Amount</th></tr></thead><tbody>${rows}</tbody></table><p style="text-align:right;font-size:18px"><strong>Total: $${escapeHtml(input.total)}</strong></p><section style="padding:14px 16px;background:#f7f7f7;border-left:3px solid #e7792d"><strong>Customer comment</strong><div style="margin-top:10px;white-space:pre-wrap">${escapeHtml(input.comment || "—")}</div></section></div>`;
  return { text, html };
}
