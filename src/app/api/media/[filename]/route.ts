import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
const mime: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif" };
export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!/^[a-f0-9-]+\.(jpg|png|webp|avif)$/i.test(filename)) return new NextResponse("Not found", { status: 404 });
  try {
    const bytes = await readFile(path.join(path.resolve(process.env.UPLOAD_DIR || "./uploads"), filename));
    return new NextResponse(bytes, { headers: { "Content-Type": mime[path.extname(filename)], "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch { return new NextResponse("Not found", { status: 404 }); }
}
