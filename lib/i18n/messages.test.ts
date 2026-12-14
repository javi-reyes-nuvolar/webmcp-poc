import { describe, expect, it } from "vitest";
import { formatPrice, formatRating } from "./format";
import { en, es, t } from "./messages";

describe("UI dictionary", () => {
  it("has the same keys in both languages and no empty strings", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const value of [...Object.values(es), ...Object.values(en)]) expect(value.trim()).not.toBe("");
  });

  it("interpolates variables and leaves unknown placeholders alone", () => {
    expect(t("es", "cart.units", { n: 2 })).toContain("2");
    expect(t("en", "cart.units", {})).toContain("{n}");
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
