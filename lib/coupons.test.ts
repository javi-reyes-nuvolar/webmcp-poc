import { describe, expect, it } from "vitest";
import { couponDiscount, couponProblem, findCoupon } from "./coupons";
import { ShopError } from "./errors";
import type { Category } from "./catalog";

const line = (sku: string, qty: number, unitPrice: number) => ({
  sku,
  name: sku,
  qty,
  unitPrice,
  lineTotal: Math.round(qty * unitPrice * 100) / 100,
});
const categoryOf = (sku: string): Category => (sku.startsWith("CF") ? "coffee" : "brewer");
const DEC_11 = new Date("2026-12-11T10:00:00Z").getTime();

describe("findCoupon", () => {
  it("accepts codes typed loosely", () => {
    expect(findCoupon(" cafe10 ").code).toBe("CAFE10");
    expect(findCoupon("Bienvenida5").code).toBe("BIENVENIDA5");
  });

  it("rejects unknown and invalid codes", () => {
    expect(() => findCoupon("X")).toThrow(new ShopError('Unknown coupon code "X".'));
    expect(() => findCoupon(5)).toThrow(new ShopError("`code` must be a non-empty string."));
    expect(() => findCoupon("  ")).toThrow(new ShopError("`code` must be a non-empty string."));
  });
});

describe("couponProblem", () => {
  it("reports an expired coupon", () => {
    expect(couponProblem(findCoupon("VERANO25"), [line("BR-100", 1, 28)], categoryOf, DEC_11)?.message).toBe(
      "Coupon VERANO25 expired on 2026-09-30.",
    );
  });

  it("accepts a coupon on its last valid day", () => {
    const lastDay = new Date("2026-09-30T23:59:59Z").getTime();
    expect(couponProblem(findCoupon("VERANO25"), [line("BR-100", 1, 28)], categoryOf, lastDay)).toBeNull();
  });

  it("reports how much is missing for the minimum subtotal", () => {
    const lines = [line("BR-100", 1, 14), line("AC-200", 1, 7.5)];
    expect(couponProblem(findCoupon("BIENVENIDA5"), lines, categoryOf, DEC_11)).toEqual({
      reason: "minSubtotal",
      message: "BIENVENIDA5 needs a subtotal of at least 30 €; the cart has 21.50 €. Add 8.50 € more.",
    });
  });

  it("reports a coffee coupon on a cart without coffee", () => {
    expect(couponProblem(findCoupon("CAFE10"), [line("BR-100", 1, 28)], categoryOf, DEC_11)).toEqual({
      reason: "noCoffee",
      message: "CAFE10 only applies to coffee and the cart has none.",
    });
  });

  it("returns null when the coupon applies", () => {
    expect(couponProblem(findCoupon("CAFE10"), [line("CF-100", 1, 14.5)], categoryOf, DEC_11)).toBeNull();
  });
});

describe("couponDiscount", () => {
  it("takes 10 % off the coffee lines only, rounded to cents", () => {
    const lines = [line("CF-100", 3, 14.5), line("BR-100", 1, 28)];
    expect(couponDiscount(findCoupon("CAFE10"), lines, categoryOf)).toBe(4.35);
  });

  it("never discounts more than the subtotal", () => {
    expect(couponDiscount(findCoupon("BIENVENIDA5"), [line("AC-200", 1, 3)], categoryOf)).toBe(3);
  });
});
