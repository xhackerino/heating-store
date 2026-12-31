import { NextResponse } from "next/server";
import { destroySession, isSameOriginRequest } from "@/lib/auth";
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Request rejected" }, { status: 403 });
  await destroySession();
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
