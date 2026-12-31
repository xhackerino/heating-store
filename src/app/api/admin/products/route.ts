import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const variantSchema = z.object({ name: z.string().trim().min(1), sku: z.string().optional(), priceMode: z.enum(["FIXED", "REQUEST"]).default("FIXED"), price: z.number().positive().max(999999999).nullable(), attributes: z.record(z.string(), z.unknown()).default({}) }).superRefine((variant, context) => {
  if (variant.priceMode === "FIXED" && variant.price === null) context.addIssue({ code: "custom", message: "Enter a price for the fixed-price variant" });
  if (variant.priceMode === "REQUEST" && variant.price !== null) context.addIssue({ code: "custom", message: "A price on request must have no amount" });
});
const productSchema = z.object({ name: z.string().trim().min(2).max(200), slug: z.string().trim().regex(/^[a-z0-9-]+$/).max(180), sku: z.string().optional(), categoryId: z.string(), description: z.string().trim().min(2), shortDescription: z.string().optional(), isPublished: z.boolean().default(false), variants: z.array(variantSchema).min(1) });
export async function GET() {
  try { await requireAdmin(); } catch { return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 }); }
  return NextResponse.json(await db.product.findMany({ include: { category: true, images: true, specifications: true, variants: true }, orderBy: { name: "asc" } }));
}
export async function POST(request: Request) {
  try { await requireAdmin(request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const parsed = productSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the product fields", details: parsed.error.flatten() }, { status: 400 });
  try {
    const p = parsed.data;
    const product = await db.product.create({ data: { name: p.name, slug: p.slug, sku: p.sku || null, categoryId: p.categoryId, description: p.description, shortDescription: p.shortDescription || null, isPublished: p.isPublished, variants: { create: p.variants.map(v => ({ name: v.name, sku: v.sku || null, priceMode: v.priceMode, price: v.price, attributes: v.attributes as Prisma.InputJsonObject })) } } });
    return NextResponse.json(product, { status: 201 });
  } catch { return NextResponse.json({ error: "Could not create the product. Check that the URL and SKU are unique." }, { status: 409 }); }
}
