import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const settingsSchema = z.object({
  companyName: z.string().trim().min(1).max(120),
  legalName: z.string().trim().min(1).max(180),
  legalAddress: z.string().trim().min(8).max(300),
  registrationNumber: z.string().regex(/^[A-Za-z0-9-]{4,20}$/),
  taxNumber: z.string().regex(/^[A-Za-z0-9-]{4,20}$/),
  phone: z.string().trim().min(7).max(40),
  orderEmail: z.string().trim().email().max(200),
  generalEmail: z.string().trim().email().max(200),
  telegram: z.string().trim().regex(/^@?[a-zA-Z0-9_]{3,32}$/),
  facebook: z.string().trim().regex(/^[a-zA-Z0-9_.]{2,64}$/),
});

export async function PATCH(request: Request) {
  try { await requireAdmin(request); }
  catch (error) {
    const csrf = error instanceof Error && error.message === "CSRF_REJECTED";
    return NextResponse.json({ error: csrf ? "Request rejected" : "Admin sign-in required" }, { status: csrf ? 403 : 401 });
  }
  const parsed = settingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the fields and the format of the company details." }, { status: 400 });
  try {
    const settings = await db.siteSettings.upsert({ where: { id: "main" }, create: { id: "main", ...parsed.data }, update: parsed.data });
    return NextResponse.json({ ok: true, settings }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to save SiteSettings", error);
    return NextResponse.json({ error: "Could not save the settings. Check the database." }, { status: 503 });
  }
}
