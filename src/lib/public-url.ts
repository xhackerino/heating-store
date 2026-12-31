const LOCAL_SITE_URL = "http://localhost:3000";

export function getPublicSiteUrl(): URL {
  const configured = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || LOCAL_SITE_URL;
  const url = new URL(configured);
  if (url.hostname === "0.0.0.0" || url.hostname === "::" || url.hostname === "[::]") {
    throw new Error("SITE_URL must be a public hostname, not a container bind address");
  }
  url.pathname = url.pathname.replace(/\/$/, "");
  url.search = "";
  url.hash = "";
  return url;
}

export function buildPublicUrl(path: string): URL {
  const pathname = path.startsWith("/") ? path : `/${path}`;
  return new URL(pathname, getPublicSiteUrl());
}
