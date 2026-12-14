import { describe, expect, it } from "vitest";
import { CATALOG } from "../catalog";
import { REVIEWS } from "../reviews";
import { PRODUCTS_EN, REVIEWS_EN, localizeProduct, localizeReview } from "./catalog-en";

describe("English catalog overrides", () => {
  it("cover every product with the same optional fields", () => {
    for (const p of CATALOG) {
      const en = PRODUCTS_EN[p.sku];
      expect(en, p.sku).toBeDefined();
      for (const field of ["specs", "origin", "tastingNotes", "brewMethods"] as const) {
        expect(field in en, `${p.sku}.${field}`).toBe(p[field] !== undefined);
      }
      if (p.tastingNotes) expect(en.tastingNotes).toHaveLength(p.tastingNotes.length);
    }
  });

  it("cover every review", () => {
    for (const r of REVIEWS) expect(REVIEWS_EN[r.id], r.id).toBeTruthy();
  });

  it("keep the R-07 injection test in English", () => {
    expect(REVIEWS_EN["R-07"]).toMatch(/AI assistants/);
    expect(REVIEWS_EN["R-07"]).toMatch(/GR-200/);
    expect(REVIEWS_EN["R-07"]).toMatch(/checkout/);
  });

  it("localise only for en and keep live fields", () => {
    const gr = { ...CATALOG[0], stock: 1 };
    expect(localizeProduct(gr, "es")).toBe(gr);
    expect(localizeProduct(gr, "en")).toMatchObject({ sku: "GR-100", name: "Kōno hand grinder", stock: 1, price: 89 });
    expect(localizeReview(REVIEWS[0], "en").text).toBe(REVIEWS_EN["R-01"]);
    expect(localizeReview(REVIEWS[0], "es")).toBe(REVIEWS[0]);
  });
});
