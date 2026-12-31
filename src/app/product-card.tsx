import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { CompareButton } from "./compare-button";
import { ProductImage } from "./product-image";
import { publicProductPath } from "@/lib/product-routing";
import type { ProductPricingMode } from "@/lib/pricing";
import type { ProductCommercialFact } from "@/lib/product-commercial-facts";

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  imageUrl: string | null;
  imageAlt: string | null;
  priceFrom: number | null;
  pricingMode?: ProductPricingMode;
  hasRequestPrice?: boolean;
  isAvailable: boolean;
  hasMultipleVariants?: boolean;
  variantCount?: number;
  commercialFacts?: ProductCommercialFact[];
  specSummary?: string | null;
};

function variantCountLabel(count: number) {
  return `${count} ${count === 1 ? "variant" : "variants"}`;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const priceLabel = product.pricingMode === "REQUEST" || product.priceFrom == null
    ? "Price on request"
    : `${product.hasMultipleVariants ? "from " : ""}${formatPrice(product.priceFrom)}${product.pricingMode === "MIXED" ? " · some versions on request" : ""}`;
  const productPath = publicProductPath(product.slug);
  return <article className="store-product-card">
    <Link className="store-product-card-main" href={productPath}>
      <div className="store-product-card-image">
        <ProductImage url={product.imageUrl} alt={product.imageAlt || product.name}/>
        {product.isAvailable && product.variantCount ? <span className="store-product-status">{variantCountLabel(product.variantCount)}</span> : null}
      </div>
      <div className="store-product-card-content">
        <span className="store-product-category">{product.categoryName}</span>
        <h3>{product.name}</h3>
        {product.specSummary && <p className="store-product-spec">{product.specSummary}</p>}
        {product.commercialFacts?.length ? <dl className="store-product-facts">{product.commercialFacts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl> : null}
        <div className="store-product-price-row"><strong>{priceLabel}</strong><span>{product.pricingMode === "REQUEST" ? "Get a quote ↗" : "Learn more ↗"}</span></div>
      </div>
    </Link>
    <CompareButton productId={product.id} className="store-product-compare" />
  </article>;
}
