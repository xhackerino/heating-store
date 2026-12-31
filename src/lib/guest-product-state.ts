export const COMPARE_STORAGE_KEY = "store-compare";
export const RECENT_STORAGE_KEY = "store-recently-viewed";
export const MAX_COMPARE_PRODUCTS = 4;
export const MAX_RECENT_PRODUCTS = 8;

function parseStringList(value: string | null, max: number): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((item): item is string => typeof item === "string" && item.length > 0))].slice(0, max);
  } catch {
    return [];
  }
}

export function readCompareIds(): string[] {
  return parseStringList(localStorage.getItem(COMPARE_STORAGE_KEY), MAX_COMPARE_PRODUCTS);
}

export function readRecentlyViewed(): string[] {
  return parseStringList(localStorage.getItem(RECENT_STORAGE_KEY), MAX_RECENT_PRODUCTS);
}

export function writeCompareIds(ids: string[]) {
  localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify([...new Set(ids)].slice(0, MAX_COMPARE_PRODUCTS)));
  window.dispatchEvent(new Event("store-compare-updated"));
}

export function addRecentlyViewed(slug: string) {
  writeRecentSlugs([slug, ...readRecentlyViewed().filter((current) => current !== slug)]);
}

export function writeRecentSlugs(slugs: string[]) {
  localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([...new Set(slugs)].slice(0, MAX_RECENT_PRODUCTS)));
}
