import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
const schema = z.object({ name: z.string().trim().min(2).max(200).optional(), slug: z.string().trim().regex(/^[a-z0-9-]+$/).max(180).optional(), sku: z.string().nullable().optional(), categoryId: z.string().optional(), description: z.string().trim().min(2).optional(), shortDescription: z.string().nullable().optional(), isPublished: z.boolean().optional(), isFeatured: z.boolean().optional() });
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin(request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid product data" }, { status: 400 });
  try { const { id } = await params; return NextResponse.json(await db.product.update({ where: { id }, data: body.data })); }
  catch { return NextResponse.json({ error: "Could not save the product" }, { status: 409 }); }
}
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin(_request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const { id } = await params;
  try { await db.product.update({ where: { id }, data: { isPublished: false } }); return NextResponse.json({ ok: true, hidden: true }); }
  catch { return NextResponse.json({ error: "Could not hide the product" }, { status: 404 }); }
}
