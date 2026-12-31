function validateProductionEnvironment() {
  const required = ["DATABASE_URL", "ADMIN_EMAIL", "ADMIN_PASSWORD_HASH", "SITE_URL", "SITE_INDEXING_ENABLED", "TRUST_PROXY_HEADERS"];
  const missing = required.filter((key) => !process.env[key]?.trim());
  const secret = process.env.AUTH_SECRET || process.env.SESSION_SECRET || "";
  const configuredHash = process.env.ADMIN_PASSWORD_HASH || "";
  const hash = configuredHash.startsWith("base64:") ? Buffer.from(configuredHash.slice(7), "base64").toString("utf8") : configuredHash;
  const hashValid = /^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/.test(hash);
  let siteUrlValid = false;
  try { siteUrlValid = new URL(process.env.SITE_URL || "").protocol === "https:"; } catch { /* invalid */ }
  if (secret.length < 32 || /change-me|replace-with|example|test/i.test(secret)) missing.push("AUTH_SECRET (must be a unique secret of at least 32 characters)");
  if (!hashValid) missing.push("ADMIN_PASSWORD_HASH (must be a bcrypt hash)");
  if (!siteUrlValid) missing.push("SITE_URL (must be an absolute HTTPS URL)");
  if (!new Set(["true", "false"]).has(process.env.SITE_INDEXING_ENABLED || "")) missing.push("SITE_INDEXING_ENABLED (set explicitly to true or false)");
  if (process.env.TRUST_PROXY_HEADERS !== "true") missing.push("TRUST_PROXY_HEADERS=true (only behind a proxy that overwrites forwarded IP headers)");
  if (missing.length) throw new Error(`Invalid production environment: ${missing.join(", ")}`);
}

export async function register() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") validateProductionEnvironment();
}
