import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, isSameOriginRequest } from "@/lib/auth";
import { clearFailedLogins, loginIsLimited, recordFailedLogin } from "@/lib/login-rate-limit";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(1024),
});
const invalidCredentials = { error: "Wrong email or password" };
const bcryptHashPattern = /^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/;

function configuredPasswordHash() {
  const configured = process.env.ADMIN_PASSWORD_HASH;
  if (!configured) return null;
  // Base64 avoids dotenv/Next expanding the dollar signs in bcrypt strings.
  const hash = configured.startsWith("base64:")
    ? Buffer.from(configured.slice("base64:".length), "base64").toString("utf8")
    : configured;
  return bcryptHashPattern.test(hash) ? hash : null;
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Request rejected" }, { status: 403 });
  }

  const retryAfter = loginIsLimited(request);
  if (retryAfter) {
    return NextResponse.json({ error: "Too many attempts. Please try again later." }, {
      status: 429,
      headers: { "Retry-After": String(retryAfter) },
    });
  }

  const parsed = credentialsSchema.safeParse(await request.json().catch(() => null));
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const passwordHash = configuredPasswordHash();
  if (!adminEmail || !passwordHash) {
    console.error("Admin auth configuration is incomplete", {
      emailConfigured: Boolean(adminEmail),
      passwordHashConfigured: Boolean(process.env.ADMIN_PASSWORD_HASH),
      passwordHashFormatValid: Boolean(passwordHash),
    });
    return NextResponse.json({ error: "Admin sign-in is not configured" }, { status: 503 });
  }

  const data = parsed.success ? parsed.data : null;
  const passwordMatches = await bcrypt.compare(data?.password ?? "invalid-request", passwordHash).catch(() => false);
  if (!data || data.email.toLowerCase() !== adminEmail || !passwordMatches) {
    const wait = recordFailedLogin(request);
    return NextResponse.json(wait ? { error: "Too many attempts. Please try again later." } : invalidCredentials, {
      status: wait ? 429 : 401,
      ...(wait ? { headers: { "Retry-After": String(wait) } } : {}),
    });
  }

  clearFailedLogins(request);
  try {
    await createSession();
  } catch {
    return NextResponse.json({ error: "Could not create an admin session" }, { status: 503 });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
