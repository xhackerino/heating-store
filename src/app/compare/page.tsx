import { SiteHeader } from "@/app/site-header";
import { SiteFooter } from "@/app/site-footer";
import { Breadcrumbs } from "@/app/breadcrumbs";
import { ComparePage } from "./compare-page";

export const metadata = { title: "Product comparison", alternates: { canonical: "/compare" }, robots: { index: false, follow: false } };

export default function CompareRoute() {
  return <div className="site-public"><SiteHeader /><div className="info-container compare-breadcrumb-wrap"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Comparison" }]} /></div><ComparePage /><SiteFooter /></div>;
}
