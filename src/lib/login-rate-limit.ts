const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;

type AttemptState = { failures: number; windowStartedAt: number; blockedUntil: number };
const attempts = new Map<string, AttemptState>();

function prune(now: number) {
  if (attempts.size < 2_000) return;
  for (const [key, state] of attempts) {
    if (state.blockedUntil <= now && now - state.windowStartedAt > WINDOW_MS) attempts.delete(key);
  }
}

export function loginIsLimited(request: Request) {
  const now = Date.now();
  prune(now);
  const state = attempts.get(clientIp(request));
  return state && state.blockedUntil > now ? Math.ceil((state.blockedUntil - now) / 1000) : 0;
}

export function recordFailedLogin(request: Request) {
  const now = Date.now();
  const key = clientIp(request);
  const previous = attempts.get(key);
  const state = !previous || now - previous.windowStartedAt > WINDOW_MS
    ? { failures: 0, windowStartedAt: now, blockedUntil: 0 }
    : previous;
  state.failures += 1;
  if (state.failures >= MAX_FAILURES) state.blockedUntil = now + BLOCK_MS;
  attempts.set(key, state);
  return state.blockedUntil > now ? Math.ceil((state.blockedUntil - now) / 1000) : 0;
}

export function clearFailedLogins(request: Request) {
  attempts.delete(clientIp(request));
}
import { clientIp } from "@/lib/request-security";
