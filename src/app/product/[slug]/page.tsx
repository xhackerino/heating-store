import { notFound } from "next/navigation";
import sanitizeHtml from "sanitize-html";
import { db } from "@/lib/db";
import { SiteHeader } from "@/app/site-header";
import { SiteFooter } from "@/app/site-footer";
import { ProductGallery } from "./product-gallery";
import { ProductControls } from "./product-controls";
import { Breadcrumbs } from "@/app/breadcrumbs";
import { redirect } from "next/navigation";
import { OUTDOOR_PRODUCT_SLUG } from "@/lib/product-routing";
import { summarizePricing } from "@/lib/pricing";
import { ProductCard } from "@/app/product-card";
import { RecentlyViewed } from "@/app/recently-viewed";
import { getPreferredProductImage } from "@/lib/product-card-image";
import { createFeedbackTimingToken } from "@/lib/feedback-spam";
import { productCommercialFacts } from "@/lib/product-commercial-facts";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === OUTDOOR_PRODUCT_SLUG) redirect("/gas");
  const product = await db.product.findUnique({ where: { slug }, select: { name: true, shortDescription: true } });
  return { title: product?.name ?? "Product", description: product?.shortDescription, alternates: { canonical: `/product/${slug}` } };
}

const descriptionSanitizer = {
  allowedTags: ["h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "blockquote", "a", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "div", "span", "hr"],
  allowedAttributes: { a: ["href", "title"], td: ["colspan", "rowspan"], th: ["colspan", "rowspan"] },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  disallowedTagsMode: "discard" as const,
};

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === OUTDOOR_PRODUCT_SLUG) redirect("/gas");
  const p = await db.product.findFirst({
    where: { slug, isPublished: true },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      specifications: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isAvailable: true }, orderBy: [{ sortOrder: "asc" }] },
    },
  });
  if (!p) notFound();
  const feedbackTimingToken = createFeedbackTimingToken();
  const safeDescription = sanitizeHtml(p.description || "", descriptionSanitizer);
  const similar = await db.product.findMany({ where: { isPublished: true, categoryId: p.categoryId, id: { not: p.id } }, take: 4, orderBy: [{ isFeatured: "desc" }, { name: "asc" }], select: {
    id: true, slug: true, name: true, category: { select: { name: true } }, images: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
    specifications: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true, value: true, unit: true, sortOrder: true } },
    variants: { where: { isAvailable: true }, orderBy: [{ sortOrder: "asc" }], select: { id: true, name: true, price: true, priceMode: true, attributes: true, sortOrder: true } },
  } });

  return <div className="site-public">
    <SiteHeader />
    <main className="container product-page">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Catalogue", href: "/catalog" }, { label: p.category.name, href: `/catalog?category=${encodeURIComponent(p.category.slug)}` }, { label: p.name }]} />
      <ProductControls
        feedbackTimingToken={feedbackTimingToken}
        productId={p.id}
        productSlug={p.slug}
        productName={p.name}
        categoryName={p.category.name}
        shortDescription={p.shortDescription}
        gallery={<ProductGallery images={p.images} name={p.name} />}
        variants={p.variants.map((variant) => ({ id: variant.id, name: variant.name, sku: variant.sku, priceMode: variant.priceMode, price: variant.price?.toString() ?? null, attributes: variant.attributes }))}
        specifications={p.specifications.map((specification) => ({ id: specification.id, name: specification.name, value: specification.value, unit: specification.unit, sortOrder: specification.sortOrder }))}
      />
      <section className="product-information">
        <div className="description-card">
          <span className="eyebrow">HEATING EQUIPMENT</span>
          <h2>Description</h2>
          {safeDescription ? <div className="rich-description" dangerouslySetInnerHTML={{ __html: safeDescription }} /> : <p className="muted">The description is being prepared.</p>}
        </div>
      </section>
      {similar.length > 0 && <section className="product-recommendation-section" aria-labelledby="similar-models-title"><div className="section-heading"><div><span className="eyebrow">FROM THIS CATEGORY</span><h2 id="similar-models-title">Similar models</h2></div></div><div className="store-product-grid">{similar.map((product) => {
        const pricing = summarizePricing(product.variants);
        const commercialFacts = productCommercialFacts(product.category.name, product.specifications, product.variants);
        const image = getPreferredProductImage(product);
        return <ProductCard key={product.id} product={{ id: product.id, slug: product.slug, name: product.name, categoryName: product.category.name, imageUrl: image?.url ?? null, imageAlt: image?.alt ?? null, priceFrom: pricing.priceFrom, pricingMode: pricing.pricingMode, hasRequestPrice: pricing.hasRequestPrice, isAvailable: product.variants.length > 0, hasMultipleVariants: product.variants.length > 1, variantCount: product.variants.length, commercialFacts }} />;
      })}</div></section>}
      <RecentlyViewed currentSlug={p.slug}/>
    </main>
    <SiteFooter />
  </div>;
}
