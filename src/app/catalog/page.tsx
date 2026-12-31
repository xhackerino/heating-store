import Link from "next/link";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { SiteHeader } from "@/app/site-header";
import { SiteFooter } from "@/app/site-footer";
import { CatalogControls } from "./catalog-controls";
import { specificationsForVariant } from "@/app/product/[slug]/variant-specifications";
import { ProductCard } from "@/app/product-card";
import { Breadcrumbs } from "@/app/breadcrumbs";
import { summarizePricing } from "@/lib/pricing";
import { getPreferredProductImage } from "@/lib/product-card-image";
import { productCommercialFacts } from "@/lib/product-commercial-facts";
import { matchesCatalogQuery } from "@/lib/catalog-search";
import { OUTDOOR_PRODUCT_SLUG, publicCategoryPath } from "@/lib/product-routing";

export const metadata = { title: "Equipment catalogue", alternates: { canonical: "/catalog" } };
export const dynamic = "force-dynamic";

type SearchParams = {
  q?: string;
  category?: string;
  min?: string;
  max?: string;
  powerMin?: string;
  powerMax?: string;
  sort?: string;
};

function numberParam(value?: string) {
  if (!value || !/^\d+(?:[.,]\d+)?$/.test(value)) return undefined;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function powerInterval(value: string) {
  const match = value.replace(/,/g, ".").match(/(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)/i);
  if (match) return [Number(match[1]), Number(match[2])] as const;
  const single = value.trim().match(/^\d+(?:\.\d+)?$/);
  if (single) return [Number(single[0]), Number(single[0])] as const;
  return null;
}

function normalized(value: string) {
  return value.toLocaleLowerCase("en-US").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

function relevance(product: { name: string; slug: string; sku: string | null; variants: { name: string; sku: string | null }[] }, query: string) {
  const q = normalized(query);
  if (!q) return 0;
  const name = normalized(product.name);
  const slug = normalized(product.slug);
  if (name === q || slug === q || product.sku?.toLocaleLowerCase() === q) return 100;
  if (product.variants.some((variant) => normalized(variant.name) === q || variant.sku?.toLocaleLowerCase() === q)) return 90;
  if (name.startsWith(q) || slug.startsWith(q)) return 70;
  if (product.variants.some((variant) => normalized(variant.name).startsWith(q))) return 60;
  return 10;
}

function recommendationRank(product: { slug: string; isFeatured: boolean }) {
  if (product.slug === OUTDOOR_PRODUCT_SLUG) return 0;
  return product.isFeatured ? 1 : 2;
}

export default async function Catalog({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const minPrice = numberParam(params.min);
  const maxPrice = numberParam(params.max);
  const minPower = numberParam(params.powerMin);
  const maxPower = numberParam(params.powerMax);
  const [categories, products] = await Promise.all([
    db.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true } }),
    db.product.findMany({
      where: { isPublished: true },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { where: { isAvailable: true }, orderBy: [{ sortOrder: "asc" }] },
        specifications: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const query = normalized(q);
  const searchDocuments = products.map((product) => {
    const names = [product.name, product.slug, product.category.name, product.sku ?? "", ...product.variants.flatMap((variant) => [variant.name, variant.sku ?? ""])].join(" ");
    const allText = [names, ...product.specifications.flatMap((specification) => [specification.name, specification.value, specification.unit ?? ""])].join(" ");
    return { id: product.id, names, allText };
  });
  const fuzzySearch = Boolean(query && !searchDocuments.some((document) => matchesCatalogQuery(document.allText, document.names, q, false)));
  const filtered = products.flatMap((product) => {
    if (params.category && product.category.slug !== params.category) return [];
    const document = searchDocuments.find((item) => item.id === product.id)!;
    if (query && !matchesCatalogQuery(document.allText, document.names, q, fuzzySearch)) return [];

    const variants = product.variants.flatMap((variant) => {
      if (variant.priceMode !== "FIXED" || variant.price == null) {
        // A numeric price range intentionally excludes REQUEST variants; they have no numeric price.
        if (minPrice !== undefined || maxPrice !== undefined) return [];
      }
      const price = variant.priceMode === "FIXED" && variant.price != null ? Number(variant.price) : null;
      if (price !== null && minPrice !== undefined && price < minPrice) return [];
      if (price !== null && maxPrice !== undefined && price > maxPrice) return [];

      const powerRow = specificationsForVariant(product.specifications, product.variants, variant)
        .find((specification) => /power/i.test(specification.name) && /kw/i.test(specification.unit ?? ""));
      const interval = powerRow ? powerInterval(powerRow.value) : null;
      if ((minPower !== undefined || maxPower !== undefined) && !interval) return [];
      if (interval && minPower !== undefined && interval[1] < minPower) return [];
      if (interval && maxPower !== undefined && interval[0] > maxPower) return [];
      return [{ ...variant, price, power: powerRow?.value ?? null }];
    });
    if ((minPrice !== undefined || maxPrice !== undefined || minPower !== undefined || maxPower !== undefined) && variants.length === 0) return [];
    return [{ ...product, catalogVariants: variants }];
  });

  const allowedSorts = ["relevance", "price-asc", "price-desc", "name-asc", "name-desc"];
  const sort = allowedSorts.includes(params.sort ?? "") ? params.sort! : "relevance";
  filtered.sort((a, b) => {
    const aPrices = a.catalogVariants.flatMap((variant) => variant.price !== null && variant.price > 0 ? [variant.price] : []);
    const bPrices = b.catalogVariants.flatMap((variant) => variant.price !== null && variant.price > 0 ? [variant.price] : []);
    const aPrice = aPrices.length ? Math.min(...aPrices) : Number.POSITIVE_INFINITY;
    const bPrice = bPrices.length ? Math.min(...bPrices) : Number.POSITIVE_INFINITY;
    if (sort === "price-asc" || sort === "price-desc") {
      const aHasPrice = Number.isFinite(aPrice);
      const bHasPrice = Number.isFinite(bPrice);
      if (aHasPrice !== bHasPrice) return aHasPrice ? -1 : 1;
      if (aHasPrice && bHasPrice && aPrice !== bPrice) return sort === "price-asc" ? aPrice - bPrice : bPrice - aPrice;
    }
    if (sort === "name-asc") return a.name.localeCompare(b.name, "en");
    if (sort === "name-desc") return b.name.localeCompare(a.name, "en");
    if (query) {
      const score = relevance(b, q) - relevance(a, q);
      if (score) return score;
    }
    const rankDifference = recommendationRank(a) - recommendationRank(b);
    if (rankDifference) return rankDifference;
    if (Number.isFinite(aPrice) && Number.isFinite(bPrice) && aPrice !== bPrice) return aPrice - bPrice;
    return a.name.localeCompare(b.name, "en");
  });

  const activeFilters = Number(Boolean(q)) + Number(Boolean(params.category)) + Number(minPrice !== undefined || maxPrice !== undefined) + Number(minPower !== undefined || maxPower !== undefined);
  const currentFilters = { q, category: params.category ?? "", min: params.min ?? "", max: params.max ?? "", powerMin: params.powerMin ?? "", powerMax: params.powerMax ?? "", sort };

  return <div className="site-public">
    <SiteHeader />
    <main className="container catalog-page catalog-page-modern">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Catalogue" }]} />
      <div className="catalog-heading"><div><span className="eyebrow">HEATING EQUIPMENT</span><h1>Catalogue</h1></div><p>Find equipment by model, power and budget.</p></div>
      <div className="catalog-workspace">
        <CatalogControls categories={categories} values={currentFilters} activeFilters={activeFilters} />
        <div className="catalog-results">
          <div className="results-caption"><span>Products found: <strong>{filtered.length}</strong></span>{q && <span>{fuzzySearch && filtered.length ? "Similar results" : `For “${q}»`}</span>}</div>
          {filtered.length ? <div className="product-grid">
            {filtered.map((product) => {
              const pricing = summarizePricing(product.catalogVariants);
              const startingPrice = pricing.priceFrom;
              const hasMultipleVariants = product.catalogVariants.length > 1;
              const commercialFacts = productCommercialFacts(product.category.name, product.specifications, product.catalogVariants);
              const image = getPreferredProductImage(product);
              return <ProductCard key={product.id} product={{ id: product.id, slug: product.slug, name: product.name, categoryName: product.category.name, imageUrl: image?.url ?? null, imageAlt: image?.alt ?? null, priceFrom: startingPrice, pricingMode: pricing.pricingMode, hasRequestPrice: pricing.hasRequestPrice, isAvailable: product.variants.length > 0, hasMultipleVariants, variantCount: product.catalogVariants.length, commercialFacts }} />;
            })}
          </div> : <div className="empty-state catalog-empty"><span className="eyebrow">CATALOGUE SEARCH</span><h2>Nothing matches these conditions</h2>{q && <p>Check the query “{q}”: remove extra characters or enter only the model or SKU.</p>}<p>Change or reset the filters to see the whole catalogue.</p><div className="catalog-empty-actions"><Link className="button" href="/catalog">Reset filters</Link><Link className="button button-secondary" href="/contacts">Contact a manager</Link></div><div className="catalog-empty-categories"><strong>Catalogue categories</strong><nav aria-label="Catalogue categories">{categories.slice(0, 5).map((category) => <Link key={category.id} href={publicCategoryPath(category.slug)}>{category.name}</Link>)}</nav></div></div>}
        </div>
      </div>
    </main>
    <SiteFooter />
  </div>;
}
