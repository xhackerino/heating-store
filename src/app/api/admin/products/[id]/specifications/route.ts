import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin(request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const parsed = z.object({ name: z.string().trim().min(1).max(120), value: z.string().trim().min(1).max(300), unit: z.string().max(40).optional() }).superRefine((item, context) => {
    if (!/power/i.test(item.name)) return;
    const isRange = /^\s*\d+(?:[.,]\d+)?\s*(?:-|–|—|to)\s*\d+(?:[.,]\d+)?\s*$/i.test(item.value);
    if (isRange) return;
    const values = item.value.match(/-\d+(?:[.,]\d+)?/g) ?? [];
    if (values.some((value) => Number(value.replace(",", ".")) < 0)) context.addIssue({ code: "custom", path: ["value"], message: "Power cannot be negative" });
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Check the specification" }, { status: 400 });
  const { id } = await params; const count = await db.productSpecification.count({ where: { productId: id } });
  try { return NextResponse.json(await db.productSpecification.create({ data: { productId: id, ...parsed.data, sortOrder: count } }), { status: 201 }); }
  catch { return NextResponse.json({ error: "Could not add the specification" }, { status: 404 }); }
}
