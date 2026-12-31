import { InfoPage } from "@/app/info-page";

export const metadata = { title: "Delivery and pickup", alternates: { canonical: "/delivery" } };

export default function DeliveryPage() {
  return <InfoPage title="Delivery" eyebrow="DELIVERY" intro="A manager agrees on the delivery method and terms after confirming the order.">
    <div className="info-steps"><article><span>01</span><h2>Send a request</h2><p>Choose equipment and leave your contacts. There is no online payment on the site.</p></article><article><span>02</span><h2>We confirm the order</h2><p>A manager checks availability and configuration.</p></article><article><span>03</span><h2>We agree on delivery</h2><p>We discuss the method, cost and timing for your address and equipment.</p></article><article><span>04</span><h2>Pickup where possible</h2><p>The place and terms for the chosen product are confirmed separately.</p></article></div>
    <section className="info-note"><h2>Pickup</h2><p>If pickup is possible for a model, a manager agrees on the place and terms. There is no public shop at the registered address.</p><p>For outdoor boilers, pickup from the manufacturer must be agreed in advance.</p></section>
    <section className="info-faq" aria-labelledby="delivery-faq-title"><span className="info-card-index">FAQ</span><h2 id="delivery-faq-title">What to know about delivery</h2>
      <details><summary>How is the delivery cost calculated?</summary><p>The cost is agreed separately and depends on the address and the chosen equipment.</p></details>
      <details><summary>Can I collect the order myself?</summary><p>Pickup is not possible for every product. Please confirm the place and terms with a manager.</p></details>
      <details><summary>Can I collect the order at the registered address?</summary><p>No. It is the registered address of the company, and customers are not received there.</p></details>
      <details><summary>Where can I collect an outdoor boiler?</summary><p>Pickup places are provided by the manufacturer and agreed with a manager in advance.</p></details>
    </section>
  </InfoPage>;
}
