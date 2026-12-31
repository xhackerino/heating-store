import { InfoPage } from "@/app/info-page";
import { getSiteSettings, telegramUrl, facebookUrl } from "@/lib/site-settings";

export const metadata = { title: "Contacts", alternates: { canonical: "/contacts" } };
export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const settings = await getSiteSettings();
  return <InfoPage title="Contacts" eyebrow="Heating Store" intro="Contact us online. We will help you choose equipment and prepare a request.">
    <div className="contact-office-grid">
      <section className="contact-office-card"><span className="info-card-index">CONTACT</span><h2>John Doe, manager</h2>
        <a className="contact-office-phone" href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`}>{settings.phone}</a>
        <p>Orders: <a href={`mailto:${settings.orderEmail}`}>{settings.orderEmail}</a></p>
        <p>General questions: <a href={`mailto:${settings.generalEmail}`}>{settings.generalEmail}</a></p>
        <div className="contact-office-links"><a href={telegramUrl(settings.telegram)} target="_blank" rel="noopener noreferrer">Telegram {settings.telegram} ↗</a><a href={facebookUrl(settings.facebook)} target="_blank" rel="noopener noreferrer">Facebook ↗</a></div>
      </section>
      <section className="contact-office-card"><span className="info-card-index">COMPANY DETAILS</span><h2>{settings.legalName}</h2>
        <p>Registration number: {settings.registrationNumber}<br/>Tax number: {settings.taxNumber}</p>
        <address><strong>Registered address</strong><br/>{settings.legalAddress}</address>
        <p>Customers are not received at the registered address.</p>
      </section>
    </div>
    <section className="info-card contact-preparation"><span className="info-card-index">WHAT TO TELL US</span><h2>Helping us answer faster</h2><p>If you already know these details, include them in your message:</p><ul><li>type of building;</li><li>approximate area;</li><li>region;</li><li>available fuel;</li><li>the model you are interested in, if you have chosen one.</li></ul><p>If something is still unknown, start with a question. A manager will help you find the missing details.</p></section>
  </InfoPage>;
}
