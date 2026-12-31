type Bucket = { startedAt: number; count: number; blockedUntil: number };
const buckets = new Map<string, Bucket>();

export function clientIp(request: Request) {
  // Forwarded IP headers are trusted only behind a proxy that overwrites them.
  if (process.env.TRUST_PROXY_HEADERS !== "true") return "untrusted-proxy-headers";
  return request.headers.get("x-real-ip")?.trim() || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export function rateLimit(request: Request, scope: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (buckets.size > 4000) for (const [key, value] of buckets) if (value.blockedUntil < now && now - value.startedAt > windowMs) buckets.delete(key);
  const key = `${scope}:${clientIp(request)}`;
  const current = buckets.get(key);
  if (current?.blockedUntil && current.blockedUntil > now) return Math.ceil((current.blockedUntil - now) / 1000);
  const bucket = !current || now - current.startedAt > windowMs ? { startedAt: now, count: 0, blockedUntil: 0 } : current;
  bucket.count += 1;
  if (bucket.count > limit) bucket.blockedUntil = now + windowMs;
  buckets.set(key, bucket);
  return bucket.blockedUntil > now ? Math.ceil((bucket.blockedUntil - now) / 1000) : 0;
}

/** Gives back one attempt taken by rateLimit() when the guarded action did not happen. */
export function releaseRateLimit(request: Request, scope: string) {
  const bucket = buckets.get(`${scope}:${clientIp(request)}`);
  if (bucket && bucket.count > 0) bucket.count -= 1;
}
