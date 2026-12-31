type PreviewImage = { url: string; alt: string | null; sortOrder?: number };
type ProductWithImages<TImage extends PreviewImage = PreviewImage> = { slug: string; images: readonly TImage[] };

// Optional overrides: which gallery image and which product represent a card or a category.
// Gallery order and database records remain untouched.
const preferredPreviewBySlug: Record<string, string> = {
  "outdoor-boiler-s": "/images/demo/outdoor.svg",
};

const representativeSlugByCategory: Record<string, string> = {
  "outdoor-gas-boilers": "outdoor-boiler-s",
  "pellet-boilers": "demo-pellet",
};

export function getPreferredProductImage<T extends PreviewImage>(product: ProductWithImages<T>): T | null {
  const preferredUrl = preferredPreviewBySlug[product.slug];
  if (product.slug === "outdoor-boiler-s") {
    return product.images.find((image) => image.url === preferredPreviewBySlug[product.slug]) ?? null;
  }
  if (preferredUrl) {
    const preferred = product.images.find((image) => image.url === preferredUrl);
    if (preferred) return preferred;
  }

  return [...product.images]
    .filter((image) => typeof image.url === "string" && image.url.trim().length > 0)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0] ?? null;
}

export function getRepresentativeProduct<T extends ProductWithImages>(categorySlug: string, products: readonly T[]): T | null {
  const preferredSlug = representativeSlugByCategory[categorySlug];
  const preferred = preferredSlug ? products.find((product) => product.slug === preferredSlug) : undefined;
  if (preferred && getPreferredProductImage(preferred)) return preferred;
  return products.find((product) => getPreferredProductImage(product)) ?? products[0] ?? null;
}
