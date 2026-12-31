import Link from "next/link";
import { InfoPage } from "@/app/info-page";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata = { title: "Privacy policy", alternates: { canonical: "/privacy" } };
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const settings = await getSiteSettings();
  return <InfoPage title="Privacy" eyebrow="YOUR DATA" intro="A short description of the data this site uses to answer messages and process requests.">
    <section className="info-card info-card-featured"><span className="info-card-index">DATA CONTROLLER</span><h2>{settings.legalName}</h2><p>Registration number: {settings.registrationNumber}. Tax number: {settings.taxNumber}.</p><p>Registered address: {settings.legalAddress}</p><p>Contact email: <a href={`mailto:${settings.generalEmail}`}>{settings.generalEmail}</a></p></section>
    <section className="info-card"><span className="info-card-index">01 / MESSAGES</span><h2>Contact details</h2><p>The contact and quote forms use your name, phone, email or Telegram, an optional comment, and the product and variant if you send the form from a product page. You give your consent yourself.</p><p>We use the data to answer your message, clarify your needs and prepare a quote.</p></section>
    <div className="info-card-grid"><article className="info-card"><span className="info-card-index">02 / ORDERS</span><h2>Equipment requests</h2><p>To process an order we use your name, phone, email, delivery address, comment and the chosen products and variants. The site does not ask for bank card details.</p></article><article className="info-card"><span className="info-card-index">03 / TECHNICAL DATA</span><h2>How the site works</h2><p>The cart is stored in your browser. To protect forms from automated and repeated requests, the server may process technical data, including your network address.</p></article></div>
    <section className="info-note"><h2>Storage and questions</h2><p>We use the data to process your message or order. We keep it no longer than needed for that and for legal requirements.</p><p>To find out what data we store about you, correct or delete it, or withdraw your consent, write to <a href={`mailto:${settings.generalEmail}`}>{settings.generalEmail}</a>.</p></section>
    <p className="info-back-link"><Link href="/contacts">Company contacts ↗</Link></p>
  </InfoPage>;
}
