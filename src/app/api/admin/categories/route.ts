import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
export async function POST(request: Request) {
  try { await requireAdmin(request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const parsed = z.object({ name: z.string().min(2).max(120), slug: z.string().regex(/^[a-z0-9-]+$/) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the category name and URL" }, { status: 400 });
  try { return NextResponse.json(await db.category.create({ data: parsed.data }), { status: 201 }); }
  catch { return NextResponse.json({ error: "This category already exists" }, { status: 409 }); }
}
