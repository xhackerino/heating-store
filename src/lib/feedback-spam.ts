import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { clientIp } from "@/lib/request-security";

const WINDOW_MS = 15 * 60 * 1000;
const DUPLICATE_WINDOW_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 5000;
const DROP_THRESHOLD = 7;
const ipBuckets = new Map<string, { startedAt: number; count: number }>();
const fingerprints = new Map<string, { at: number; count: number }>();
let lastPrunedAt = 0;

export type FeedbackSpamInput = {
  request: Request;
  message: string;
  contact: string;
  route: string;
  honeypotFilled: boolean;
  timingToken: string;
};

export type FeedbackSpamAssessment = {
  score: number;
  reasons: string[];
  drop: boolean;
  ipHash: string;
  fingerprint: string;
  timingAgeMs: number | null;
};

function secret() {
  return process.env.FEEDBACK_TIMING_SECRET || process.env.AUTH_SECRET || "";
}

function signature(timestamp: string) {
  const key = secret();
  return key ? createHmac("sha256", key).update(`feedback:${timestamp}`).digest("hex") : "";
}

/** Signed server-issued token prevents trusting a client-supplied clock. */
export function createFeedbackTimingToken() {
  const timestamp = Date.now().toString(36);
  const signed = signature(timestamp);
  return signed ? `${timestamp}.${signed}` : "";
}

function verifyTimingToken(token: string) {
  const [timestamp, supplied, extra] = token.split(".");
  if (!timestamp || !supplied || extra || !/^[a-z0-9]+$/.test(timestamp)) return null;
  const expected = signature(timestamp);
  if (!expected || !/^[a-f0-9]{64}$/i.test(supplied)) return null;
  const expectedBuffer = Buffer.from(expected, "hex");
  const suppliedBuffer = Buffer.from(supplied, "hex");
  if (expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) return null;
  const issuedAt = Number.parseInt(timestamp, 36);
  const age = Date.now() - issuedAt;
  if (!Number.isFinite(age) || age < -30_000 || age > 24 * 60 * 60 * 1000) return null;
  return Math.max(0, age);
}

function normalized(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("en-US").replace(/\s+/g, " ").trim();
}

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function prune(now: number) {
  if (now - lastPrunedAt < 60_000) {
    while (ipBuckets.size > MAX_ENTRIES) ipBuckets.delete(ipBuckets.keys().next().value!);
    while (fingerprints.size > MAX_ENTRIES) fingerprints.delete(fingerprints.keys().next().value!);
    return;
  }
  lastPrunedAt = now;
  for (const [key, bucket] of ipBuckets) if (now - bucket.startedAt > WINDOW_MS) ipBuckets.delete(key);
  for (const [key, entry] of fingerprints) if (now - entry.at > DUPLICATE_WINDOW_MS) fingerprints.delete(key);
  while (ipBuckets.size > MAX_ENTRIES) ipBuckets.delete(ipBuckets.keys().next().value!);
  while (fingerprints.size > MAX_ENTRIES) fingerprints.delete(fingerprints.keys().next().value!);
}

function countIp(ipHash: string, now: number) {
  const current = ipBuckets.get(ipHash);
  const bucket = !current || now - current.startedAt > WINDOW_MS ? { startedAt: now, count: 0 } : current;
  bucket.count += 1;
  ipBuckets.set(ipHash, bucket);
  return bucket.count;
}

function countFingerprint(key: string, now: number) {
  const current = fingerprints.get(key);
  const entry = !current || now - current.at > DUPLICATE_WINDOW_MS ? { at: now, count: 0 } : current;
  entry.at = now;
  entry.count += 1;
  fingerprints.set(key, entry);
  return entry.count;
}

export function assessFeedbackSpam(input: FeedbackSpamInput): FeedbackSpamAssessment {
  const now = Date.now();
  prune(now);
  const reasons: string[] = [];
  let score = 0;
  const msg = normalized(input.message);
  const address = clientIp(input.request);
  const ipHash = hash(address);
  const timingAgeMs = verifyTimingToken(input.timingToken);

  if (input.honeypotFilled) { score += 100; reasons.push("honeypot"); }
  if (timingAgeMs === null) { score += 3; reasons.push("timing_token_invalid"); }
  else if (timingAgeMs < 700) { score += 4; reasons.push("submitted_under_700ms"); }
  else if (timingAgeMs < 1800) { score += 2; reasons.push("submitted_under_1800ms"); }

  const urls = msg.match(/(?:https?:\/\/|www\.)[^\s<>"']+|\b[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:\/[^\s<>"']*)?/gi) ?? [];
  const domains = new Set(urls.map((url) => url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#:\s]/)[0].replace(/[.,;!]+$/, "").toLowerCase()).filter(Boolean));
  if (urls.length === 1) { score += 1; reasons.push("one_url"); }
  else if (urls.length >= 2 && urls.length <= 3) { score += 4; reasons.push("multiple_urls"); }
  else if (urls.length >= 4) { score += 6; reasons.push("many_urls"); }
  if (/<\s*a\b[^>]*\bhref\s*=/i.test(input.message)) { score += 6; reasons.push("html_anchor"); }
  if (/\[url(?:=|\])/i.test(input.message)) { score += 5; reasons.push("bbcode_url"); }
  if (domains.size >= 3) { score += domains.size >= 5 ? 6 : 4; reasons.push("many_domains"); }

  const adPatterns = [
    /(?:seo|search engine optimization|website promotion)/i,
    /(?:guest post|guest article|backlink|buy links|link placement)/i,
    /(?:casino|sports betting|crypto(?:currency| invest)|forex)/i,
    /(?:our services|increase your traffic|top\s*\d+\s*(?:on|in)\s*google|guaranteed rankings|digital marketing services)/i,
  ];
  const adMatches = adPatterns.filter((pattern) => pattern.test(input.message)).length;
  if (adMatches === 1) { score += 3; reasons.push("promotional_pattern"); }
  else if (adMatches > 1) { score += 7; reasons.push("multiple_promotional_patterns"); }

  if (input.message.length > 1800) { score += 2; reasons.push("very_long_message"); }
  else if (input.message.length > 1300) { score += 1; reasons.push("long_message"); }

  // Avoid treating every visitor as one IP when proxy headers are deliberately untrusted/missing.
  const ipCount = address === "untrusted-proxy-headers" || address === "unknown" ? 0 : countIp(ipHash, now);
  if (ipCount >= 12) { score += 7; reasons.push("ip_burst_12_plus"); }
  else if (ipCount >= 8) { score += 3; reasons.push("ip_burst_8_plus"); }

  const fingerprintBase = `${input.route}\n${normalized(input.contact)}\n${msg}`;
  const fingerprint = hash(fingerprintBase);
  // Ignore the generic no-comment placeholder; duplicate detection is useful for substantive text.
  if (msg.length >= 30) {
    const duplicateCount = countFingerprint(fingerprint, now);
    if (duplicateCount >= 4) { score += 8; reasons.push("duplicate_4_plus"); }
    else if (duplicateCount >= 3) { score += 7; reasons.push("duplicate_message_3_plus"); }
    else if (duplicateCount >= 2) { score += 4; reasons.push("duplicate_message"); }
  }

  return { score, reasons, drop: score >= DROP_THRESHOLD, ipHash, fingerprint, timingAgeMs };
}

export function logFeedbackSpamDrop(assessment: FeedbackSpamAssessment) {
  console.info("Feedback silently dropped", {
    score: assessment.score,
    reasons: assessment.reasons,
    timestamp: new Date().toISOString(),
    ipHash: assessment.ipHash.slice(0, 16),
    fingerprint: assessment.fingerprint.slice(0, 16),
    timingAgeMs: assessment.timingAgeMs,
  });
}

// Exposed for isolated local checks; no persistent state is cleared by application routes.
export function resetFeedbackSpamStateForTests() {
  ipBuckets.clear();
  fingerprints.clear();
  lastPrunedAt = 0;
}
