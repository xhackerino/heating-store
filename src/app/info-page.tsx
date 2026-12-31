import Link from "next/link";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { Breadcrumbs } from "./breadcrumbs";

export function InfoPage({ title, eyebrow, intro, children }: { title: string; eyebrow: string; intro: string; children: React.ReactNode }) {
  return <div className="site-public">
    <SiteHeader />
    <main id="main-content" className="info-page">
      <div className="info-container">
        <Breadcrumbs className="info-breadcrumbs" items={[{ label: "Home", href: "/" }, { label: title }]} />
        <header className="info-page-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{intro}</p></header>
        <div className="info-page-content">{children}</div>
        <aside className="info-cta"><div><span className="eyebrow">NEED HELP?</span><h2>We can help with equipment and orders</h2></div><Link className="button" href="/contacts">Contact us <span aria-hidden="true">↗</span></Link></aside>
      </div>
    </main>
    <SiteFooter />
  </div>;
}
