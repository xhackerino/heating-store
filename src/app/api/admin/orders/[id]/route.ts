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
  if (!id || id.length > 64) return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
  try {
    await db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id }, select: { id: true } });
      if (!order) throw new Error("ORDER_NOT_FOUND");
      await tx.orderItem.deleteMany({ where: { orderId: order.id } });
      await tx.order.delete({ where: { id: order.id } });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "ORDER_NOT_FOUND") return NextResponse.json({ error: "Order not found" }, { status: 404 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return NextResponse.json({ error: "Order not found" }, { status: 404 });
    console.error("Admin order deletion failed", error);
    return NextResponse.json({ error: "Could not delete the order" }, { status: 500 });
  }
}
