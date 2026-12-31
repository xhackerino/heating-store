import { InfoPage } from "@/app/info-page";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata = { title: "About us", alternates: { canonical: "/about" } };
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const settings = await getSiteSettings();
  return <InfoPage title="About us" eyebrow="Heating Store" intro="We help choose heating equipment for homes, commercial buildings and production sites.">
    <section className="info-card info-card-featured"><span className="info-card-index">WHAT WE DO</span><h2>Equipment for a specific job</h2><p>The catalogue contains boilers and heating equipment in several versions. We help compare models with the needs of the building, check availability and agree on the order.</p></section>
    <section className="info-company-details"><div><span className="info-card-index">COMPANY DETAILS</span><h2>{settings.legalName}</h2><dl><div><dt>Registration number</dt><dd>{settings.registrationNumber}</dd></div><div><dt>Tax number</dt><dd>{settings.taxNumber}</dd></div></dl><address><strong>Registered address</strong><br/>{settings.legalAddress}</address><p className="info-address-note">This is a registered address only. Customers are not received there.</p></div><aside><span className="eyebrow">MANUFACTURERS</span><h2>Direct supply</h2><p>We work with manufacturers directly and agree on the configuration before the order.</p></aside></section>
    <section className="info-card info-workflow"><span className="info-card-index">HOW WE WORK</span><h2>From the task to an agreed order</h2><ol><li><strong>Clarify the task</strong><span>We discuss the building, the region and the data you already have.</span></li><li><strong>Choose the equipment</strong><span>We match your request with the models and versions in the catalogue.</span></li><li><strong>Agree on the configuration and price</strong><span>We check what the chosen version includes and the order terms.</span></li><li><strong>Arrange pickup or delivery</strong><span>A manager agrees on the delivery method with you.</span></li></ol></section>
  </InfoPage>;
}
