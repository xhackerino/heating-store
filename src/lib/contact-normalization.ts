export type ContactMethod = "phone" | "email" | "telegram";

export function normalizeContact(method: ContactMethod, input: string): string | null {
  const value = input.trim();
  if (method === "email") {
    const normalized = value.toLocaleLowerCase("en-US");
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
  }
  if (method === "telegram") {
    const username = value.replace(/^https?:\/\/(?:www\.)?t\.me\//i, "").replace(/^@/, "");
    return /^[A-Za-z0-9_]{5,32}$/.test(username) ? `@${username}` : null;
  }

  // Stored in the international format; a ten-digit number without a country code is treated as a US one.
  const digits = value.replace(/\D/g, "");
  if (value.startsWith("+")) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits[0] === "1") return `+${digits}`;
  return null;
}
