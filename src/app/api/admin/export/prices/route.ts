import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getVariantSku } from "@/lib/variant-sku";
export async function GET() {
  try { await requireAdmin(); } catch { return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 }); }
  const rows = await db.productVariant.findMany({ include: { product: true }, orderBy: [{ product: { name: "asc" } }, { sortOrder: "asc" }] });
  const quote = (v: string) => `"${v.replaceAll('"', '""')}"`;
  const csv = ["variant_id;product_slug;product_name;variant_name;sku;price_mode;price;currency", ...rows.map(v => [v.id, v.product.slug, v.product.name, v.name, getVariantSku(v.sku, v.attributes) || "", v.priceMode, v.price === null ? "" : Number(v.price).toFixed(2), v.currency].map(quote).join(";"))].join("\r\n");
  return new NextResponse(`\uFEFF${csv}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=prices.csv" } });
}
