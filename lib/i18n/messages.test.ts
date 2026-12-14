import { describe, expect, it } from "vitest";
import { formatPrice, formatRating } from "./format";
import { en, es, t, tp } from "./messages";

describe("UI dictionary", () => {
  it("has the same keys in both languages and no empty strings", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const value of [...Object.values(es), ...Object.values(en)]) expect(value.trim()).not.toBe("");
  });

  it("interpolates variables and leaves unknown placeholders alone", () => {
    expect(t("es", "shop.inStock", { n: 2 })).toBe("2 en stock");
    expect(t("en", "shop.inStock", {})).toBe("{n} in stock");
  });
});

describe("formatting", () => {
  it("formats prices and ratings per locale", () => {
    expect(formatPrice("en", 14.5)).toBe("€14.50");
    expect(formatPrice("es", 14.5)).toContain("14,50");
    expect(formatRating("es", 4.5)).toBe("4,5");
    expect(formatRating("en", 4.5)).toBe("4.5");
  });
});

describe("keys the components use", () => {
  it("exist for every category, roast, order status and coupon", async () => {
    const { CATEGORIES } = await import("../catalog");
    const { COUPONS } = await import("../coupons");
    const keys = [
      ...CATEGORIES.map((c) => `category.${c}`),
      ...["light", "medium", "dark"].map((r) => `roast.${r}`),
      ...["confirmed", "preparing", "shipped"].map((s) => `status.${s}`),
      ...COUPONS.map((c) => `coupon.${c.code}`),
      "header.shop",
      "header.orders",
      "hero.title",
      "cart.title",
      "product.reviews",
      "orders.title",
      "newsletter.title",
      "agent.activity",
      "footer.note",
      "meta.title",
      "locale.switch",
    ];
    for (const key of keys) expect(es, key).toHaveProperty([key]);
  });
});

describe("plural messages", () => {
  it("pick the singular or plural form by count", () => {
    expect(tp("es", "agent.calls", 1)).toBe("1 llamada");
    expect(tp("es", "agent.calls", 2)).toBe("2 llamadas");
    expect(tp("en", "agent.calls", 1)).toBe("1 call");
    expect(tp("en", "agent.calls", 0)).toBe("0 calls");
    expect(tp("es", "product.reviewCount", 1, { rating: "5" })).toBe("5 · 1 reseña");
    expect(tp("en", "header.cartLabel", 1, { total: "€1.00" })).toBe("Cart: 1 item, €1.00");
  });
});

describe("page metadata", () => {
  it("has a description in both languages", () => {
    expect(t("en", "meta.description")).toMatch(/WebMCP/);
    expect(t("es", "meta.description")).toMatch(/WebMCP/);
  });
});
