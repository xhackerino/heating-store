import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
  } catch (error) {
    const csrf = error instanceof Error && error.message === "CSRF_REJECTED";
    return NextResponse.json({ error: csrf ? "Request rejected" : "Admin sign-in required" }, { status: csrf ? 403 : 401 });
  }

  const { id } = await params;
  if (!id || id.length > 64) return NextResponse.json({ error: "Invalid message ID" }, { status: 400 });
  try {
    await db.feedbackMessage.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }
    console.error("Admin feedback deletion failed", error);
    return NextResponse.json({ error: "Could not delete the message" }, { status: 500 });
  }
}
