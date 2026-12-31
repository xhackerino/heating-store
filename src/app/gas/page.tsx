import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { OUTDOOR_PRODUCT_SLUG } from "@/lib/product-routing";
import { SiteHeader } from "@/app/site-header";
import { SiteFooter } from "@/app/site-footer";
import { Breadcrumbs } from "@/app/breadcrumbs";
import { ProductControls } from "@/app/product/[slug]/product-controls";
import { ProductGallery } from "@/app/product/[slug]/product-gallery";
import { createFeedbackTimingToken } from "@/lib/feedback-spam";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Outdoor gas boilers, Model S — Heating Store" },
  description: "Outdoor gas boilers for heating and hot water. Choose a version by its options; delivery is calculated separately.",
  alternates: { canonical: "/gas" },
};

export default async function GasPage() {
  const product = await db.product.findFirst({
    where: { slug: OUTDOOR_PRODUCT_SLUG, isPublished: true },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      specifications: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isAvailable: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!product) notFound();
  const feedbackTimingToken = createFeedbackTimingToken();

  const variants = product.variants.map((variant) => ({ id: variant.id, name: variant.name, sku: variant.sku, priceMode: variant.priceMode, price: variant.price?.toString() ?? null, attributes: variant.attributes }));
  const specifications = product.specifications.map((specification) => ({ id: specification.id, name: specification.name, value: specification.value, unit: specification.unit, sortOrder: specification.sortOrder }));
  const gallery = product.images.filter((image) => image.url === "/images/demo/outdoor.svg").map((image) => ({ id: image.id, url: image.url, alt: image.alt }));

  return <div className="site-public gas-public-page">
    <SiteHeader />
    <main className="gas-page">
      <div className="gas-container"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Outdoor gas boilers", href: "/gas" }, { label: "Model S" }]} /></div>
      <section className="gas-container gas-configuration-section" id="configuration" aria-label="Product: Model S">
        <ProductControls feedbackTimingToken={feedbackTimingToken} productId={product.id} productSlug={product.slug} productName={product.name} heading="Outdoor gas boilers, Model S" categoryName={product.category.name} shortDescription="An outdoor gas boiler for heating and hot water in private homes." gallery={<ProductGallery images={gallery} name={product.name}/>} variants={variants} specifications={specifications}/>
      </section>

      <div className="gas-container gas-detail-sections">
        <section className="gas-detail-section" aria-labelledby="gas-model-title"><span className="eyebrow">Model S</span><h2 id="gas-model-title">About the model</h2><p>Model S is an outdoor solution for heating and hot water in private homes. It is installed on the outside wall of the building. Operating temperature: from −45 °C.</p></section>
        <section className="gas-detail-section" aria-labelledby="gas-features-title"><span className="eyebrow">FEATURES</span><h2 id="gas-features-title">Key features</h2><div className="gas-feature-grid"><article><b>01</b><h3>Outdoor installation</h3><p>Installed on the outside wall of the building.</p></article><article><b>02</b><h3>Heating and hot water</h3><p>Covers both heating and hot water for a private home.</p></article><article><b>03</b><h3>Cold climate</h3><p>Designed to work at low temperatures.</p></article><article><b>04</b><h3>Works down to −45 °C</h3><p>Operating range: from −45 °C to +40 °C.</p></article></div></section>
        <section className="gas-detail-section" aria-labelledby="gas-base-title"><span className="eyebrow">CONFIGURATION</span><h2 id="gas-base-title">Included as standard</h2><ul className="gas-equipment-grid"><li>Domestic gas boiler</li><li>Room thermostat</li><li>Electric heater</li><li>Coaxial flue with an anti-icing system</li><li>Insulated housing</li><li>Installation kit</li><li>1 m flexible connection</li><li>Interior lighting</li></ul></section>
        <section className="gas-detail-section" aria-labelledby="gas-variants-title"><span className="eyebrow">AVAILABLE VARIANTS</span><h2 id="gas-variants-title">Versions</h2><p>The version depends on power, circuit type, internal boiler, gas line and remote monitoring. Versions in the catalogue: {product.variants.length}. Choose the options above to see the matching variant.</p><div className="gas-line-grid"><article className="gas-line-card"><h3>Without a gas line</h3><p>The gas meter and shut-off valves must be part of the external gas pipe project and installed before the boiler.</p><p>The internal gas boiler is connected with a flexible hose, which is included.</p></article><article className="gas-line-card"><h3>With a gas meter</h3><p>Model S comes with a gas line and a gas meter with telemetry.</p><p className="gas-notice">When ordering, specify the gas flow direction: right to left or left to right.</p></article></div><p className="gas-detail-note">Telemetry may require a SIM card and setup for the server of the gas supplier; the exact terms depend on the region.</p></section>
        <section className="gas-detail-section gas-color-section" aria-labelledby="gas-color-title"><span className="eyebrow">PRODUCTION AND DELIVERY</span><h2 id="gas-color-title">Colours, production time and pickup</h2><div className="gas-facts-grid"><article><h3>Housing colours</h3><p>Housing: RAL 5005 blue, RAL 8017 brown, RAL 7016 dark grey.</p><p>Door: RAL 9003 white.</p></article><article><h3>Production time</h3><p>10–30 working days, or from stock.</p></article><article><h3>Pickup from the manufacturer</h3><p>Only by prior agreement with a manager and the manufacturer.</p><p>The pickup place is agreed with a manager before shipping.</p></article></div></section>
        <section className="gas-detail-section gas-final-cta"><span className="eyebrow">CHOOSE A CONFIGURATION</span><h2>Choose a version</h2><p>Delivery is calculated separately; a manager will confirm availability and timing.</p><a className="button" href="#configuration">Choose a configuration <span aria-hidden="true">↑</span></a></section>
      </div>
    </main>
    <SiteFooter />
  </div>;
}
