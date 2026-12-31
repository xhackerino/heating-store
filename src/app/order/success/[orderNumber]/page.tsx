import Link from "next/link";
import { SiteHeader } from "@/app/site-header";
import { SiteFooter } from "@/app/site-footer";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { isValidOrderAccessKey } from "@/lib/order-access";

export const metadata = { title: "Request received", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function OrderSuccessPage({ params, searchParams }: { params: Promise<{ orderNumber: string }>; searchParams: Promise<{ key?: string | string[] }> }) {
  const { orderNumber } = await params;
  if (!/^HS-\d{2}-\d{5,}$/.test(orderNumber) || !isValidOrderAccessKey(orderNumber, (await searchParams).key)) notFound();
  const order = await db.order.findUnique({
    where: { orderNumber },
    select: {
      orderNumber: true,
      total: true,
      items: { select: { productNameSnapshot: true, variantNameSnapshot: true, skuSnapshot: true, priceSnapshot: true, quantity: true, lineTotal: true } },
    },
  });
  if (!order) notFound();

  return <div className="site-public">
    <SiteHeader />
    <main id="main-content" className="container order-success-page">
      <section className="order-success-card">
        <span className="order-success-check" aria-hidden="true">✓</span>
        <span className="eyebrow">REQUEST RECEIVED</span>
        <h1>Thank you! Your order has been placed.</h1>
        <p>We will contact you to confirm the order and agree on the details.</p>
        <div className="success-order-number"><span>Order number</span><strong>{order.orderNumber}</strong></div>
        <div className="success-order-lines">{order.items.map((item, index) => <div className="success-order-line" key={index}>
          <div><strong>{item.productNameSnapshot}</strong><span>{item.variantNameSnapshot}{item.skuSnapshot ? ` · ${item.skuSnapshot}` : ""}</span><small>{item.quantity} × {formatPrice(item.priceSnapshot)}</small></div>
          <b>{formatPrice(item.lineTotal)}</b>
        </div>)}</div>
        <div className="success-order-total"><span>Total</span><strong>{formatPrice(order.total)}</strong></div>
        <Link className="button" href="/catalog">Back to the catalogue <span aria-hidden="true">↗</span></Link>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
