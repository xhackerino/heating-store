import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  orders: [] as Array<Record<string, any>>,
  variants: [] as Array<Record<string, any>>,
  sequence: 10000,
  afterTasks: [] as Array<() => Promise<void>>,
  sendMail: vi.fn(),
}));

vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => Promise<void>) => { state.afterTasks.push(task); },
}));
vi.mock("@/lib/email-notifications", () => ({ sendAdminNotification: state.sendMail }));
vi.mock("@/lib/site-settings", () => ({ getSiteSettings: async () => ({ orderEmail: "orders@example.test" }) }));
vi.mock("@/lib/db", () => {
  const tx = {
    order: {
      findUnique: async ({ where }: any) => state.orders.find((order) => order.idempotencyKey === where.idempotencyKey) ?? null,
      create: async ({ data }: any) => { const order = { ...data, createdAt: new Date() }; state.orders.push(order); return order; },
    },
    productVariant: { findMany: async ({ where }: any) => state.variants.filter((variant) => where.id.in.includes(variant.id)) },
    $queryRaw: async () => [{ value: BigInt(++state.sequence) }],
  };
  return { db: { ...tx, $transaction: (run: (client: typeof tx) => unknown) => run(tx) } };
});

import { POST } from "@/app/api/orders/route";
import { isValidOrderAccessKey } from "@/lib/order-access";

let ip = 0;
function order(overrides: Record<string, unknown> = {}) {
  return {
    customerName: "John Doe", phone: "(202) 555-0123", email: "Buyer@Example.test", deliveryAddress: "123 Example Street, Springfield",
    comment: "", consent: true, website: "", idempotencyKey: crypto.randomUUID(),
    items: [{ variantId: "v1", quantity: 2, expectedPrice: 1500.5 }], ...overrides,
  };
}
function send(body: unknown) {
  return POST(new Request("http://localhost/api/orders", { method: "POST", headers: { "x-real-ip": `10.0.0.${ip}` }, body: JSON.stringify(body) }));
}

beforeEach(() => {
  ip += 1;
  state.orders = [];
  state.afterTasks = [];
  state.sendMail.mockReset();
  state.variants = [{ id: "v1", name: "100 kW", sku: "A-1", attributes: {}, price: new Prisma.Decimal("1500.50"), product: { name: "Boiler" } }];
});

describe("POST /api/orders", () => {
  it("creates an order with server-side totals and a valid access key", async () => {
    const response = await send(order());
    const result = await response.json();
    expect(response.status).toBe(201);
    expect(result.total).toBe(3001);
    expect(isValidOrderAccessKey(result.orderNumber, result.accessKey)).toBe(true);
    expect(state.orders[0]).toMatchObject({ phone: "+12025550123", email: "buyer@example.test" });
  });

  it("responds before the notification email is sent", async () => {
    expect((await send(order())).status).toBe(201);
    expect(state.sendMail).not.toHaveBeenCalled();
    await state.afterTasks[0]();
    expect(state.sendMail).toHaveBeenCalledOnce();
    expect(state.sendMail.mock.calls[0][0].to).toBe("orders@example.test");
  });

  it("does not count invalid or rejected attempts towards the order limit", async () => {
    for (let i = 0; i < 6; i++) expect((await send(order({ phone: "123" }))).status).toBe(400);
    for (let i = 0; i < 6; i++) expect((await send(order({ items: [{ variantId: "v1", quantity: 1, expectedPrice: 1 }] }))).status).toBe(409);
    expect((await send(order())).status).toBe(201);
  });

  it("blocks the sixth created order from one address", async () => {
    for (let i = 0; i < 5; i++) expect((await send(order())).status).toBe(201);
    const blocked = await send(order());
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(state.orders).toHaveLength(5);
  });

  it("returns the same order when a request is repeated", async () => {
    const body = order();
    const first = await (await send(body)).json();
    const repeated = await send(body);
    expect(repeated.status).toBe(200);
    expect(await repeated.json()).toEqual(first);
    expect(state.orders).toHaveLength(1);
    expect(state.afterTasks).toHaveLength(1);
  });

  it("rejects unavailable variants and missing consent", async () => {
    expect((await send(order({ items: [{ variantId: "missing", quantity: 1 }] }))).status).toBe(400);
    const noConsent = await send(order({ consent: false }));
    expect(noConsent.status).toBe(400);
    expect((await noConsent.json()).fieldErrors).toHaveProperty("consent");
    expect(state.orders).toHaveLength(0);
  });

  it("does not expose database errors to the customer", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    state.variants = [new Proxy({}, { get() { throw new Prisma.PrismaClientUnknownRequestError("secret host", { clientVersion: "x" }); } })];
    const response = await send(order());
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("secret host");
  });
});
