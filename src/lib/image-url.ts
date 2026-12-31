export function publicImageUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url;
  return `/${url.replace(/^\/+/, "")}`;
}
