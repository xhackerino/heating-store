import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { cursorFrom, getOrdersPage } from "@/lib/admin-lists";
import { requireAdmin } from "@/lib/auth";
export async function GET(request: Request) {
  try { await requireAdmin(); } catch { return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 }); }
  return NextResponse.json(await getOrdersPage(cursorFrom(request)), { headers: { "Cache-Control": "no-store" } });
}
export async function PATCH(request: Request) {
  try { await requireAdmin(request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const parsed = z.object({ id: z.string(), status: z.enum(["NEW", "CONTACTED", "CONFIRMED", "IN_PROGRESS", "PROCESSING", "COMPLETED", "CANCELLED"]) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  await db.order.update({ where: { id: parsed.data.id }, data: { status: parsed.data.status } });
  return NextResponse.json({ ok: true });
}
