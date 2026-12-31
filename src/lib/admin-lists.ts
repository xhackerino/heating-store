import { db } from "@/lib/db";

export const ADMIN_PAGE_SIZE = 50;

// Fetch one extra row to learn whether another page exists.
function toPage<Row, Item>(rows: Row[], map: (row: Row) => Item) {
  return { items: rows.slice(0, ADMIN_PAGE_SIZE).map(map), hasMore: rows.length > ADMIN_PAGE_SIZE };
}

function pageArgs(cursor?: string) {
  return {
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    take: ADMIN_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  };
}

export function cursorFrom(request: Request) {
  const cursor = new URL(request.url).searchParams.get("cursor");
  return cursor && cursor.length <= 64 ? cursor : undefined;
}

export async function getOrdersPage(cursor?: string) {
  const rows = await db.order.findMany({ include: { items: true }, ...pageArgs(cursor) });
  return toPage(rows, (order) => ({
    id: order.id,
    number: order.orderNumber,
    name: order.customerName,
    phone: order.phone,
    email: order.email,
    address: order.deliveryAddress,
    comment: order.comment,
    fulfillmentMethod: order.fulfillmentMethod,
    status: order.status as string,
    total: Number(order.total),
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({ productName: item.productNameSnapshot, variantName: item.variantNameSnapshot, sku: item.skuSnapshot, quantity: item.quantity, unitPrice: Number(item.priceSnapshot), lineTotal: Number(item.lineTotal) })),
  }));
}

export async function getFeedbackPage(cursor?: string) {
  const rows = await db.feedbackMessage.findMany(pageArgs(cursor));
  return toPage(rows, (message) => ({ id: message.id, name: message.name, phone: message.phone, email: message.email, message: message.message, createdAt: message.createdAt.toISOString() }));
}
