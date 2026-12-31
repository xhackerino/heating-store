import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { consolidateItems } from "@/lib/order-input";
import { getVariantSku } from "@/lib/variant-sku";

const quoteSchema = z.object({ items: z.array(z.object({ variantId: z.string().min(1).max(100), quantity: z.number().int().min(1).max(99), previousPrice: z.number().finite().nonnegative().optional() })).min(1).max(50) });

export async function POST(request: Request) {
  const parsed = quoteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "The cart is empty or contains invalid items" }, { status: 400 });
  let items: ReturnType<typeof consolidateItems>;
  try { items = consolidateItems(parsed.data.items); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid quantity" }, { status: 400 }); }

  const variants = await db.productVariant.findMany({
    where: { id: { in: items.map((item) => item.variantId) }, product: { isPublished: true } },
    include: { product: { select: { name: true } } },
  });
  if (variants.length !== items.length || variants.some((variant) => !variant.isAvailable)) return NextResponse.json({ error: "One of the variants is no longer available. Contact a manager to find a replacement." , kind: "unavailable" }, { status: 409 });
  if (variants.some((variant) => variant.priceMode !== "FIXED" || variant.price == null || Number(variant.price) <= 0)) return NextResponse.json({ error: "One of the variants is now priced individually. Contact a manager." , kind: "request" }, { status: 409 });
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const lines = items.map((item) => {
    const variant = byId.get(item.variantId)!;
    const price = Number(variant.price);
    if (!Number.isFinite(price) || price <= 0) throw new Error("This variant cannot be ordered at a list price. Request a quote.");
    return {
      variantId: variant.id,
      productName: variant.product.name,
      variantName: variant.name,
      sku: getVariantSku(variant.sku, variant.attributes),
      quantity: item.quantity,
      price,
      lineTotal: price * item.quantity,
    };
  });
  const previousPrices = new Map(parsed.data.items.map((item) => [item.variantId, item.previousPrice]));
  const priceChanged = lines.some((item) => {
    const previous = previousPrices.get(item.variantId);
    return previous !== undefined && Math.round(previous * 100) !== Math.round(item.price * 100);
  });
  return NextResponse.json({ items: lines, total: lines.reduce((sum, item) => sum + item.lineTotal, 0), priceChanged });
}
