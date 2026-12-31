import { jwtVerify, SignJWT } from "jose";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const COOKIE = "store_admin";
const PRODUCTION_COOKIE = "__Host-store_admin";
const SESSION_TTL_SECONDS = 8 * 60 * 60;

function cookieName() {
  return process.env.NODE_ENV === "production" ? PRODUCTION_COOKIE : COOKIE;
}

function signingKey() {
  const secret = process.env.AUTH_SECRET || process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const trustProxy = process.env.TRUST_PROXY_HEADERS === "true";
    const forwardedHost = trustProxy ? request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() : undefined;
    const host = forwardedHost || request.headers.get("host");
    const forwardedProtocol = trustProxy ? request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() : undefined;
    const protocol = forwardedProtocol || new URL(request.url).protocol.slice(0, -1);
    const allowedOrigins = new Set([new URL(request.url).origin]);
    if (host) allowedOrigins.add(`${protocol}://${host}`);
    return allowedOrigins.has(new URL(origin).origin);
  } catch {
    return false;
  }
}

export async function createSession() {
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const token = await new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("heating-store")
    .setAudience("heating-store-admin")
    .setIssuedAt()
    .setJti(sessionId)
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(signingKey());

  await db.adminSession.create({ data: { id: sessionId, expiresAt } });
  (await cookies()).set(cookieName(), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(cookieName())?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, signingKey(), {
        algorithms: ["HS256"],
        issuer: "heating-store",
        audience: "heating-store-admin",
      });
      if (payload.jti) await db.adminSession.deleteMany({ where: { id: payload.jti } });
    } catch {
      // Always expire malformed, expired, or unverifiable cookies.
    }
  }
  for (const name of [COOKIE, PRODUCTION_COOKIE]) {
    store.set(name, "", {
      httpOnly: true,
      secure: name === PRODUCTION_COOKIE || process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
  }
}

export async function isAdmin() {
  const token = (await cookies()).get(cookieName())?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, signingKey(), {
      algorithms: ["HS256"],
      issuer: "heating-store",
      audience: "heating-store-admin",
    });
    if (payload.role !== "admin" || !payload.jti) return false;
    const session = await db.adminSession.findUnique({ where: { id: payload.jti }, select: { expiresAt: true } });
    return Boolean(session && session.expiresAt > new Date());
  } catch {
    return false;
  }
}

export async function requireAdmin(request?: Request) {
  if (request && !["GET", "HEAD", "OPTIONS"].includes(request.method) && !isSameOriginRequest(request)) {
    throw new Error("CSRF_REJECTED");
  }
  if (!(await isAdmin())) throw new Error("UNAUTHORIZED");
}
