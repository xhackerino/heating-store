import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Order numbers are sequential, so the confirmation page also needs an unguessable key.
 * It is derived from the server secret and does not have to be stored.
 */
export function orderAccessKey(orderNumber: string) {
  const secret = process.env.AUTH_SECRET || process.env.SESSION_SECRET;
  if (!secret) return "";
  return createHmac("sha256", secret).update(`order-access:${orderNumber}`).digest("hex").slice(0, 32);
}

export function isValidOrderAccessKey(orderNumber: string, supplied: unknown) {
  const expected = orderAccessKey(orderNumber);
  if (!expected || typeof supplied !== "string" || !/^[a-f0-9]{32}$/.test(supplied)) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(supplied, "hex"));
}
