import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
const types: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/avif": ".avif" };
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin(request); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "CSRF_REJECTED" ? "Request rejected" : "Admin sign-in required" }, { status: error instanceof Error && error.message === "CSRF_REJECTED" ? 403 : 401 }); }
  const { id } = await params;
  const product = await db.product.findUnique({ where: { id }, include: { images: true } });
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  const form = await request.formData(); const file = form.get("file");
  if (!(file instanceof File) || !types[file.type] || file.size > 8 * 1024 * 1024) return NextResponse.json({ error: "Upload a JPG, PNG, WebP or AVIF file up to 8 MB" }, { status: 400 });
  const directory = path.resolve(process.env.UPLOAD_DIR || "./uploads"); await mkdir(directory, { recursive: true });
  const filename = `${randomUUID()}${types[file.type]}`; await writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()));
  const image = await db.productImage.create({ data: { productId: id, url: `/api/media/${filename}`, alt: product.name, sortOrder: product.images.length } });
  return NextResponse.json(image, { status: 201 });
}
