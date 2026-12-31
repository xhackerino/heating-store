import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin(request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const parsed = z.object({ name: z.string().trim().min(1).max(120), sku: z.string().max(80).optional(), priceMode: z.enum(["FIXED", "REQUEST"]).default("FIXED"), price: z.number().positive().max(999999999).nullable(), attributes: z.record(z.string(), z.unknown()).default({}) }).superRefine((value, context) => {
    if (value.priceMode === "FIXED" && value.price === null) context.addIssue({ code: "custom", message: "Enter a fixed price" });
    if (value.priceMode === "REQUEST" && value.price !== null) context.addIssue({ code: "custom", message: "Do not enter an amount for a price on request" });
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter an amount greater than zero for a fixed price; a price on request must have no amount" }, { status: 400 });
  try { const { id } = await params; const count = await db.productVariant.count({ where: { productId: id } }); const item = await db.productVariant.create({ data: { productId: id, name: parsed.data.name, sku: parsed.data.sku || null, priceMode: parsed.data.priceMode, price: parsed.data.price, attributes: parsed.data.attributes as Prisma.InputJsonObject, sortOrder: count } }); return NextResponse.json(item, { status: 201 }); }
  catch { return NextResponse.json({ error: "Could not add the variant. Check the SKU." }, { status: 409 }); }
}
