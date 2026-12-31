import { InfoPage } from "@/app/info-page";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata = { title: "Warranty", alternates: { canonical: "/warranty" } };
export const dynamic = "force-dynamic";

export default async function WarrantyPage() {
  const settings = await getSiteSettings();
  return <InfoPage title="Warranty" eyebrow="CUSTOMER SUPPORT" intro="The equipment is covered by the manufacturer warranty. The period and terms depend on the model and configuration.">
    <section className="info-card info-card-featured"><span className="info-card-index">MODEL DOCUMENTATION</span><h2>Terms for the chosen equipment</h2><p>Before ordering, ask a manager about the exact period, service terms and documents for the chosen model.</p></section>
    <section className="info-card info-warranty-steps"><span className="info-card-index">IF YOU HAVE A PROBLEM WITH THE EQUIPMENT</span><h2>What to do</h2><ol><li>Contact the store by phone or email.</li><li>Give the equipment model or the order number.</li><li>Briefly describe the problem.</li><li>Prepare documents and photos if a manager asks for them.</li><li>Get instructions on the next steps under the terms of the manufacturer.</li></ol><p>Warranty service is defined by the manufacturer and the documentation of the model.</p></section>
    <section className="info-note"><h2>Contact the store</h2><p>We will help you with the next steps.</p><p><a href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`}>{settings.phone}</a> · <a href={`mailto:${settings.generalEmail}`}>{settings.generalEmail}</a></p></section>
  </InfoPage>;
}
