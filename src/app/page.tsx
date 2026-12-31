import Link from "next/link";
import { db } from "@/lib/db";
import { publicImageUrl } from "@/lib/image-url";
import { getSiteSettings, telegramUrl, facebookUrl } from "@/lib/site-settings";
import { ProductCard } from "./product-card";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { OUTDOOR_PRODUCT_SLUG, publicCategoryPath, publicProductPath } from "@/lib/product-routing";
import { summarizePricing } from "@/lib/pricing";
import { getPreferredProductImage, getRepresentativeProduct } from "@/lib/product-card-image";
import { createFeedbackTimingToken } from "@/lib/feedback-spam";
import { ConsultationForm } from "./consultation-form";
import type { Metadata } from "next";
import { productCommercialFacts } from "@/lib/product-commercial-facts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { alternates: { canonical: "/" } };

type HomeSearchParams = { feedback?: string };

export default async function Home({ searchParams }: { searchParams?: Promise<HomeSearchParams> }) {
  const params = searchParams ? await searchParams : {};
  const [categories, allProducts, settings] = await Promise.all([
    db.category.findMany({
      where: { isActive: true, slug: { not: "catalog" }, products: { some: { isPublished: true } } },
      orderBy: { sortOrder: "asc" },
      take: 6,
      select: { id: true, name: true, slug: true },
    }),
    db.product.findMany({
      where: { isPublished: true, category: { slug: { not: "catalog" } } },
      include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
          variants: { where: { isAvailable: true }, orderBy: [{ price: "asc" }, { sortOrder: "asc" }], select: { id: true, name: true, attributes: true, price: true, priceMode: true } },
          specifications: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true, value: true, unit: true, sortOrder: true } },
      },
      orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    }),
    getSiteSettings(),
  ]);

  const outdoorProduct = allProducts.find((product) => product.slug === OUTDOOR_PRODUCT_SLUG);
  const sortedProducts = allProducts
    .filter((product) => product.slug !== OUTDOOR_PRODUCT_SLUG && product.variants.length > 0)
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || (summarizePricing(a.variants).priceFrom ?? Number.MAX_SAFE_INTEGER) - (summarizePricing(b.variants).priceFrom ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name, "en"));
  const products = sortedProducts.slice(0, 4);
  const popularProducts = sortedProducts.filter((product) => product.category.slug !== "istochniki-bespereboinogo-pitaniya").slice(0, 4);
  const heroProduct = outdoorProduct ?? products.find((product) => getPreferredProductImage(product)) ?? allProducts.find((product) => getPreferredProductImage(product));
  const heroImage = heroProduct ? getPreferredProductImage(heroProduct) : null;
  const feedbackMessage = params.feedback === "sent" ? "Thank you, your request has been sent. A manager will contact you." : params.feedback === "error" ? "Check your name and contacts, and agree to the processing of your data." : "";
  const feedbackTimingToken = createFeedbackTimingToken();

  return <div className="site-public">
    <SiteHeader />
    <main id="main-content" className="home-page">
      <section className="home-hero">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            {outdoorProduct ? <><span className="eyebrow"><i/> Heating Store · Outdoor boilers</span>
              <h1>Outdoor gas boilers <em>Model S</em></h1>
              <p>A modern solution for heating and hot water in private homes. Custom configuration, supplied directly by the manufacturer.</p>
              <div className="home-hero-actions"><Link className="button" href="/gas#configuration">Get a quote <span aria-hidden="true">↗</span></Link><Link className="button button-secondary" href="/gas">Learn more</Link></div>
              <div className="home-hero-proof"><span className="proof-mark" aria-hidden="true">✓</span><span>Configured for your building<br/><small>Supplied directly by the manufacturer.</small></span></div>
            </> : <><span className="eyebrow"><i/> HEATING EQUIPMENT</span>
              <h1>Boilers and heating systems <em>for homes and businesses</em></h1>
              <p>We help choose equipment for your building, pick the right version and place an order confirmed by a manager.</p>
              <div className="home-hero-actions"><Link className="button" href="/catalog">View the catalogue <span aria-hidden="true">↗</span></Link><Link className="button button-secondary" href="#consultation">Get advice</Link></div>
              <div className="home-hero-proof"><span className="proof-mark" aria-hidden="true">✓</span><span>Chosen to fit your building<br/><small>Models and versions from the current catalogue</small></span></div></>}
          </div>
          <div className="home-hero-visual">
            {heroImage ? <img src={publicImageUrl(heroImage.url)} alt={heroImage.alt || heroProduct!.name} fetchPriority="high" decoding="async" /> : <div className="hero-image-placeholder" aria-label="Heating boiler"><span>HS</span></div>}
            <div className="hero-image-label"><span>{outdoorProduct ? "OUTDOOR GAS BOILERS" : "HEATING EQUIPMENT"}</span><strong>{heroProduct?.name ?? "For different heating needs"}</strong>{heroProduct && <Link href={publicProductPath(heroProduct.slug)}>{outdoorProduct ? "About Model S" : "View model"} <span aria-hidden="true">↗</span></Link>}</div>
            <span className="hero-visual-index" aria-hidden="true"><img src="/brand/mark.svg" alt=""/></span>
          </div>
        </div>
      </section>

      {outdoorProduct && <section className="gas-advantages-strip" aria-label="Advantages of Model S"><span>Outdoor installation</span><span>Heating and hot water</span><span>Works down to −45 °C</span><span>Direct supply</span></section>}

      <section className="home-section home-categories" aria-labelledby="categories-title">
        <div className="section-heading"><div><span className="eyebrow">CHOOSE BY TASK</span><h2 id="categories-title">Equipment</h2></div><Link className="section-more" href="/catalog">Full catalogue <span aria-hidden="true">↗</span></Link></div>
        {categories.length ? <div className="category-grid-modern">{categories.map((category, index) => {
          const categoryProducts = allProducts.filter((product) => product.category.slug === category.slug);
          const categoryProduct = getRepresentativeProduct(category.slug, categoryProducts);
          const image = categoryProduct ? getPreferredProductImage(categoryProduct) : null;
          return <Link className="category-card-modern" href={publicCategoryPath(category.slug)} key={category.id}>
            <div className="category-card-top"><span className="category-number">{String(index + 1).padStart(2, "0")}</span></div>
            <div className={"category-card-media" + (image ? " has-image" : " is-typographic")} aria-hidden="true">{image ? <img src={publicImageUrl(image.url)} alt="" loading="lazy" decoding="async"/> : <img className="category-brand-fallback" src="/brand/mark.svg" alt="" loading="lazy" decoding="async"/>}</div>
            <div className="category-card-footer"><strong className="category-card-title">{category.name}</strong><span className="category-card-arrow" aria-hidden="true">↗</span></div>
          </Link>;
        })}</div> : <p className="empty-catalog-note">The equipment catalogue is coming soon.</p>}
      </section>

      {outdoorProduct && <section className="gas-home-priority" aria-labelledby="gas-home-process-title"><div className="gas-container"><div className="gas-home-process-intro"><span className="eyebrow">Heating Store · Outdoor boilers</span><h2 id="gas-home-process-title">How to choose a Model S</h2><p>We collect the initial data, choose a version and send you the configuration for approval.</p></div><ol className="gas-home-process"><li><span>01</span><strong>You describe the building</strong><small>Region, task, available fuel and initial data.</small></li><li><span>02</span><strong>We choose a configuration</strong><small>We match your needs with the available versions.</small></li><li><span>03</span><strong>We agree on the quote</strong><small>We confirm what is included and the price.</small></li><li><span>04</span><strong>We arrange delivery</strong><small>We agree on the delivery method and the next steps.</small></li></ol><div className="gas-home-process-actions"><Link className="button" href="/gas">About Model S <span aria-hidden="true">↗</span></Link><Link className="text-link-orange" href="#consultation">Ask a question</Link></div></div></section>}
      <section className="home-section home-models" aria-labelledby="models-title">
        <div className="section-heading"><div><span className="eyebrow">HEATING EQUIPMENT</span><h2 id="models-title">Popular models</h2></div><Link className="section-more" href="/catalog">Go to the catalogue <span aria-hidden="true">↗</span></Link></div>
        {popularProducts.length ? <div className="store-product-grid">{popularProducts.map((product) => {
          const pricing = summarizePricing(product.variants);
          const price = pricing.priceFrom;
          const commercialFacts = productCommercialFacts(product.category.name, product.specifications, product.variants);
          const image = getPreferredProductImage(product);
          return <ProductCard key={product.id} product={{ id: product.id, slug: product.slug, name: product.name, categoryName: product.category.name, imageUrl: image?.url ?? null, imageAlt: image?.alt ?? null, priceFrom: price, pricingMode: pricing.pricingMode, hasRequestPrice: pricing.hasRequestPrice, isAvailable: product.variants.length > 0, hasMultipleVariants: product.variants.length > 1, variantCount: product.variants.length, commercialFacts }} />;
        })}</div> : <p className="empty-catalog-note">Products appear here after they are added to the catalogue.</p>}
      </section>

      <section className="home-about" aria-labelledby="about-title">
        <div className="home-about-inner"><div className="about-monogram" aria-hidden="true"><img src="/brand/mark.svg" alt=""/></div><div className="home-about-copy"><span className="eyebrow">COMPANY</span><h2 id="about-title">{settings.legalName}</h2><p>We supply heating equipment and help choose a configuration for your building.</p><div className="home-about-contact"><a href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`}>{settings.phone}</a><a href={`mailto:${settings.generalEmail}`}>{settings.generalEmail}</a></div><Link className="text-link-orange" href="/about">About us and company details <span aria-hidden="true">↗</span></Link></div><div className="about-side-note"><span>WE WORK WITH</span><strong>Private<br/>and commercial buildings</strong><small>Every choice starts with the task and the system parameters.</small></div></div>
      </section>

      <section className="home-section home-benefits" aria-labelledby="benefits-title">
        <div className="section-heading"><div><span className="eyebrow">FROM START TO FINISH</span><h2 id="benefits-title">Help at every step</h2></div></div>
        <div className="benefit-grid">
          <article className="benefit-card"><span className="benefit-index">01</span><span className="benefit-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M5 25V12l11-7 11 7v13M11 25v-8h10v8M3 25h26"/></svg></span><h3>Choice by parameters</h3><p>We help choose a suitable model and version for your building.</p></article>
          <article className="benefit-card"><span className="benefit-index">02</span><span className="benefit-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M4 10h15v13H4zM19 14h5l4 5v4h-9zM9 26a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM23 26a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/></svg></span><h3>Delivery</h3><p>A manager agrees on the method and terms of delivery or pickup.</p></article>
          <article className="benefit-card"><span className="benefit-index">03</span><span className="benefit-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 4 26 8v7c0 6-4 10-10 13C10 25 6 21 6 15V8zM11 16l3 3 7-7"/></svg></span><h3>Manufacturer warranty</h3><p>Warranty terms depend on the model and are stated in its documentation.</p></article>
          <article className="benefit-card"><span className="benefit-index">04</span><span className="benefit-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M6 7h20v15H15l-6 5v-5H6zM11 13h10M11 17h7"/></svg></span><h3>A manager to talk to</h3><p>We confirm availability, answer questions and agree on the next steps.</p></article>
        </div>
      </section>

      <section className="consultation-section" id="consultation" aria-labelledby="consultation-title">
        <div className="consultation-inner"><div className="consultation-copy"><span className="eyebrow">HELP WITH CHOOSING</span><h2 id="consultation-title">Not sure which boiler to choose?</h2><p>Leave your contacts and describe the task. We will help you compare models and versions.</p><div className="consultation-contact"><span>You can also call</span><a href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`}>{settings.phone}</a></div></div>
          <ConsultationForm feedbackTimingToken={feedbackTimingToken} initialMessage={feedbackMessage}/>
        </div>
      </section>

      <section className="home-contacts" id="contacts" aria-labelledby="contacts-title">
        <div className="section-heading"><div><span className="eyebrow">GET IN TOUCH</span><h2 id="contacts-title">Contacts</h2></div><a className="section-more" href={`mailto:${settings.orderEmail}`}>Write to us <span aria-hidden="true">↗</span></a></div>
        <div className="home-office-grid"><article className="home-office-card"><span className="office-label">ONLINE COMPANY</span><h3>Heating Store</h3><p>We work with orders online. Customers are not received at the registered address.</p><a className="office-phone" href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`}>{settings.phone}</a><div className="office-links"><a href={telegramUrl(settings.telegram)} target="_blank" rel="noopener noreferrer">Telegram {settings.telegram}</a><a href={facebookUrl(settings.facebook)} target="_blank" rel="noopener noreferrer">Facebook</a></div></article></div>
        <div className="home-contact-bottom"><span>Orders</span><a href={`mailto:${settings.orderEmail}`}>{settings.orderEmail}</a><span>General questions</span><a href={`mailto:${settings.generalEmail}`}>{settings.generalEmail}</a></div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
