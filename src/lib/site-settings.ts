import { db } from "@/lib/db";
import { DEFAULT_SITE_SETTINGS, type SiteSettingsData } from "@/lib/site-settings-defaults";

export { DEFAULT_SITE_SETTINGS, type SiteSettingsData } from "@/lib/site-settings-defaults";

export async function getSiteSettings(): Promise<SiteSettingsData> {
  const stored = await db.siteSettings.findUnique({ where: { id: "main" } }).catch(() => null);
  if (!stored) return { ...DEFAULT_SITE_SETTINGS };
  return Object.fromEntries(Object.keys(DEFAULT_SITE_SETTINGS).map((key) => [key, stored[key as keyof typeof DEFAULT_SITE_SETTINGS] ?? DEFAULT_SITE_SETTINGS[key as keyof typeof DEFAULT_SITE_SETTINGS]])) as SiteSettingsData;
}

export function telegramUrl(handle: string) {
  return `https://t.me/${handle.replace(/^@/, "")}`;
}

export function facebookUrl(page: string) {
  return `https://www.facebook.com/${page.replace(/^@/, "")}`;
}
