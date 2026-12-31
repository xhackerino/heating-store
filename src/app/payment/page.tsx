import { InfoPage } from "@/app/info-page";

export const metadata = { title: "Payment", alternates: { canonical: "/payment" } };

export default function PaymentPage() {
  return <InfoPage title="Payment" eyebrow="NO ONLINE PAYMENT" intro="The site accepts equipment requests. It has no payment buttons and does not charge you.">
    <section className="info-card info-card-featured"><span className="info-card-index">HOW IT WORKS</span><h2>A manager agrees on the payment method</h2><p>After you send a request, a manager confirms the items and availability, agrees on the payment method and sends an invoice if needed.</p></section>
    <section className="info-note"><h2>Confirmation first</h2><p>The cart total is recalculated from the current prices when you send the request. The order is not an online payment.</p></section>
  </InfoPage>;
}
