import { after, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { consolidateItems } from "@/lib/order-input";
import { getSiteSettings } from "@/lib/site-settings";
import { sendAdminNotification } from "@/lib/email-notifications";
import { rateLimit, releaseRateLimit } from "@/lib/request-security";
import { getVariantSku } from "@/lib/variant-sku";
import { formatOrderEmail } from "@/lib/notification-templates";
import { orderAccessKey } from "@/lib/order-access";
import { normalizeContact } from "@/lib/contact-normalization";

const orderSchema = z.object({
  customerName: z.string().trim().min(2, "Enter your full name").max(120),
  phone: z.string().trim().min(5, "Enter your phone number").max(40).refine((value) => {
    return normalizeContact("phone", value) !== null;
  }, "Enter a phone number like +1 202 555 0123").transform((value) => normalizeContact("phone", value) ?? value),
  email: z.string().trim().email("Enter a valid email").max(200).transform((value) => value.toLocaleLowerCase("en-US")),
  deliveryAddress: z.string().trim().min(5, "Enter your address").max(400),
  comment: z.string().trim().max(2000).optional().or(z.literal("")),
  idempotencyKey: z.string().uuid(),
  consent: z.literal(true),
  website: z.string().max(500).optional(),
  items: z.array(z.object({ variantId: z.string().min(1).max(100), quantity: z.number().int().min(1).max(99), expectedPrice: z.number().finite().nonnegative().optional() })).min(1).max(50),
});

function validationError(issues: z.ZodIssue[]) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (key !== "form" && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return NextResponse.json({ error: "Check the highlighted fields and the items in the order.", fieldErrors }, { status: 400 });
}

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function tooManyOrders(retryAfter: number) {
  return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
}

function orderResponse(order: { orderNumber: string; total: Prisma.Decimal }, status: number) {
  return NextResponse.json({ orderNumber: order.orderNumber, accessKey: orderAccessKey(order.orderNumber), total: Number(order.total) }, { status });
}

export async function POST(request: Request) {
  // A generous cap on all requests; the strict one below counts only orders that were created.
  const attemptsRetryAfter = rateLimit(request, "order-attempt", 60, 60 * 60 * 1000);
  if (attemptsRetryAfter) return tooManyOrders(attemptsRetryAfter);
  const parsed = orderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error.issues);
  if (parsed.data.website?.trim()) return NextResponse.json({ error: "Check the required fields and the items in the order" }, { status: 400 });

  let items: ReturnType<typeof consolidateItems>;
  try { items = consolidateItems(parsed.data.items); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid quantity" }, { status: 400 }); }

  const retryAfter = rateLimit(request, "order", 5, 60 * 60 * 1000);
  if (retryAfter) return tooManyOrders(retryAfter);
  let orderCreated = false;
  try {
    const created = await db.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { idempotencyKey: parsed.data.idempotencyKey }, select: { orderNumber: true, total: true } });
      if (existing) return { orderNumber: existing.orderNumber, total: existing.total, duplicate: true as const };

      const variants = await tx.productVariant.findMany({
        where: { id: { in: items.map((item) => item.variantId) }, isAvailable: true, priceMode: "FIXED", price: { gt: 0 }, product: { isPublished: true } },
        include: { product: { select: { name: true } } },
      });
      if (variants.length !== items.length) throw new Error("One of the variants is no longer available. Refresh the cart.");
      const byId = new Map(variants.map((variant) => [variant.id, variant]));
      const expectedPrices = new Map(parsed.data.items.map((item) => [item.variantId, item.expectedPrice]));
      const priceChanged = items.some((item) => {
        const expected = expectedPrices.get(item.variantId);
        const current = byId.get(item.variantId)?.price;
        return expected !== undefined && current !== undefined && current !== null && expected !== Number(current);
      });
      if (priceChanged) throw new Error("PRICE_UPDATED");
      const lines = items.map((item) => {
        const variant = byId.get(item.variantId);
        if (!variant || variant.price === null) throw new Error("One of the variants is no longer available. Refresh the cart.");
        const price = variant.price;
        const lineTotal = price.mul(item.quantity);
        return {
          variantId: variant.id,
          productNameSnapshot: variant.product.name,
          variantNameSnapshot: variant.name,
          skuSnapshot: getVariantSku(variant.sku, variant.attributes),
          priceSnapshot: price,
          quantity: item.quantity,
          lineTotal,
        };
      });
      const total = lines.reduce((sum, line) => sum.add(line.lineTotal), new Prisma.Decimal(0));
      const [{ value: publicSequence }] = await tx.$queryRaw<Array<{ value: bigint }>>`SELECT nextval('"OrderPublicNumberSeq"') AS value`;
      const orderNumber = `HS-${String(new Date().getFullYear()).slice(-2)}-${String(publicSequence).padStart(5, "0")}`;
      const order = await tx.order.create({
        data: {
          orderNumber,
          customerName: parsed.data.customerName,
          phone: parsed.data.phone,
          email: parsed.data.email,
          deliveryAddress: parsed.data.deliveryAddress,
          fulfillmentMethod: "To be agreed with a manager",
          comment: parsed.data.comment || null,
          idempotencyKey: parsed.data.idempotencyKey,
          total,
          items: { create: lines },
        },
        select: { orderNumber: true, total: true, createdAt: true },
      });
      return { ...order, duplicate: false as const, details: lines };
    });
    if (!created.duplicate) {
      orderCreated = true;
      // The order is stored; a slow or broken mail server must not delay the customer.
      after(async () => {
        const settings = await getSiteSettings();
        const recipient = process.env.ORDER_NOTIFY_TO || settings.orderEmail || "shop@example.com";
        const email = formatOrderEmail({
          number: created.orderNumber,
          date: created.createdAt,
          customerName: parsed.data.customerName,
          phone: parsed.data.phone,
          email: parsed.data.email,
          address: parsed.data.deliveryAddress,
          fulfillmentMethod: "To be agreed with a manager",
          comment: parsed.data.comment || null,
          items: created.details.map((item) => ({ productName: item.productNameSnapshot, variantName: item.variantNameSnapshot, sku: item.skuSnapshot, quantity: item.quantity, unitPrice: item.priceSnapshot.toString(), lineTotal: item.lineTotal.toString() })),
          total: created.total.toString(),
        });
        await sendAdminNotification({ to: recipient, subject: `New order ${created.orderNumber} — Heating Store`, text: email.text, html: email.html, replyTo: parsed.data.email });
      });
    }
    return orderResponse(created, created.duplicate ? 200 : 201);
  } catch (error) {
    if (isUniqueConflict(error)) {
      const existing = await db.order.findUnique({ where: { idempotencyKey: parsed.data.idempotencyKey }, select: { orderNumber: true, total: true } });
      if (existing) return orderResponse(existing, 200);
    }
    if (!(error instanceof Error) || error.name.startsWith("PrismaClient")) {
      console.error("Order creation failed", error);
      return NextResponse.json({ error: "Could not place the order. Please try again or contact a manager." }, { status: 500 });
    }
    const message = error.message;
    if (message === "PRICE_UPDATED") return NextResponse.json({ error: "A price has changed. We recalculated the cart: check the new total before sending.", kind: "price_changed" }, { status: 409 });
    return NextResponse.json({ error: message }, { status: 400 });
  } finally {
    if (!orderCreated) releaseRateLimit(request, "order");
  }
}
