import { describe, expect, it } from "vitest";
import { matchesCatalogQuery } from "@/lib/catalog-search";
import { normalizeContact } from "@/lib/contact-normalization";
import { isValidOrderAccessKey, orderAccessKey } from "@/lib/order-access";
import { consolidateItems } from "@/lib/order-input";
import { publicVariantPrice, summarizePricing } from "@/lib/pricing";

describe("order access key", () => {
  it("accepts only the key of the same order", () => {
    const key = orderAccessKey("HS-26-10001");
    expect(isValidOrderAccessKey("HS-26-10001", key)).toBe(true);
    expect(isValidOrderAccessKey("HS-26-10002", key)).toBe(false);
    for (const wrong of [undefined, "", "0".repeat(32), [key]]) expect(isValidOrderAccessKey("HS-26-10001", wrong)).toBe(false);
  });
});

describe("cart items", () => {
  it("merges repeated variants and enforces the quantity limit", () => {
    expect(consolidateItems([{ variantId: "a", quantity: 2 }, { variantId: "a", quantity: 3 }])).toEqual([{ variantId: "a", quantity: 5 }]);
    expect(() => consolidateItems([{ variantId: "a", quantity: 60 }, { variantId: "a", quantity: 40 }])).toThrow();
  });
});

describe("contacts", () => {
  it("normalizes supported formats and rejects the rest", () => {
    expect(normalizeContact("phone", "(202) 555-0123")).toBe("+12025550123");
    expect(normalizeContact("phone", "+358 40 123 4567")).toBe("+358401234567");
    expect(normalizeContact("phone", "123")).toBeNull();
    expect(normalizeContact("telegram", "https://t.me/some_user")).toBe("@some_user");
    expect(normalizeContact("email", " User@Example.test ")).toBe("user@example.test");
  });
});

describe("pricing", () => {
  it("ignores unavailable variants and hides request prices", () => {
    expect(summarizePricing([{ priceMode: "FIXED", price: 100, isAvailable: false }, { priceMode: "FIXED", price: "250.5" }, { priceMode: "REQUEST", price: null }]))
      .toEqual({ priceFrom: 250.5, pricingMode: "MIXED", hasRequestPrice: true });
    expect(publicVariantPrice({ priceMode: "REQUEST", price: 10 })).toBeNull();
  });
});

describe("catalogue search", () => {
  const text = "Demo Pellet 25 Pellet boilers Power 25 kW";
  const matches = (query: string, allowFuzzy = false) => matchesCatalogQuery(text, "Demo Pellet 25", query, allowFuzzy);

  it("matches plurals and compact spellings", () => {
    for (const query of ["pellets boiler", "pellet25", "25kw"]) expect(matches(query)).toBe(true);
    expect(matches("wood")).toBe(false);
  });

  it("tolerates a typo only in fuzzy mode", () => {
    expect(matches("pelet")).toBe(false);
    expect(matches("pelet", true)).toBe(true);
  });
});
