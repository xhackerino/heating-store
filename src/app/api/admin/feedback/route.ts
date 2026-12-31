import { NextResponse } from "next/server";
import { cursorFrom, getFeedbackPage } from "@/lib/admin-lists";
import { requireAdmin } from "@/lib/auth";
export async function GET(request: Request) {
  try { await requireAdmin(); } catch { return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 }); }
  return NextResponse.json(await getFeedbackPage(cursorFrom(request)), { headers: { "Cache-Control": "no-store" } });
}
