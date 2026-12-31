import Link from "next/link";
import { SiteHeader } from "@/app/site-header";
import { SiteFooter } from "@/app/site-footer";
import { CheckoutForm } from "./checkout-form";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function CheckoutPage() {
  return <div className="site-public">
    <SiteHeader />
    <main className="container checkout-page">
      <div className="breadcrumbs"><Link href="/">Home</Link><span>/</span><Link href="/cart">Cart</Link><span>/</span><span>Checkout</span></div>
      <div className="checkout-page-heading"><span className="eyebrow">EQUIPMENT REQUEST</span><h1>Checkout</h1><p>Leave your contacts and address. A manager will confirm availability and agree on the details.</p></div>
      <CheckoutForm />
    </main>
    <SiteFooter />
  </div>;
}
