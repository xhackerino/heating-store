export const OUTDOOR_PRODUCT_SLUG = "outdoor-boiler-s";
export const OUTDOOR_CATEGORY_SLUG = "outdoor-gas-boilers";

export function publicProductPath(slug: string) {
  return slug === OUTDOOR_PRODUCT_SLUG ? "/gas" : `/product/${slug}`;
}

export function publicCategoryPath(slug: string) {
  return slug === OUTDOOR_CATEGORY_SLUG ? "/gas" : `/catalog?category=${encodeURIComponent(slug)}`;
}
