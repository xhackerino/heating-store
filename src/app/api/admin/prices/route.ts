import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const schema = z.object({ updates: z.array(z.object({ id: z.string(), priceMode: z.enum(["FIXED", "REQUEST"]).default("FIXED"), price: z.number().positive().max(999999999).nullable() }).superRefine((item, context) => {
  if (item.priceMode === "FIXED" && item.price === null) context.addIssue({ code: "custom", message: "Enter an amount for a fixed price" });
  if (item.priceMode === "REQUEST" && item.price !== null) context.addIssue({ code: "custom", message: "A price on request must have no amount" });
})).min(1).max(500) });
export async function PATCH(request: Request) {
  try { await requireAdmin(request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter an amount greater than zero for a fixed price; leave it empty for a price on request" }, { status: 400 });
  const ids = [...new Set(parsed.data.updates.map(u => u.id))];
  if (ids.length !== parsed.data.updates.length) return NextResponse.json({ error: "Some variants are repeated" }, { status: 400 });
  await db.$transaction(parsed.data.updates.map(u => db.productVariant.update({ where: { id: u.id }, data: { priceMode: u.priceMode, price: u.price } })));
  return NextResponse.json({ updated: ids.length });
}
