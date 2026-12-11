// Discount coupons. Pure rules: lib/shop.ts keeps the applied coupon and
// re-checks it after every cart change.

import type { Category } from "./catalog";
import { ShopError } from "./errors";

export type Coupon = {
  code: string;
  description: string;
  kind: "fixed" | "percentCoffee" | "percent";
  /** EUR for `fixed`, percentage otherwise. */
  amount: number;
  minSubtotal?: number;
  /** YYYY-MM-DD, last valid day (UTC). */
  expires?: string;
};

export type CouponProblem = { reason: "expired" | "minSubtotal" | "noCoffee"; message: string };

type Line = { sku: string; lineTotal: number };

export const COUPONS: readonly Coupon[] = [
  { code: "BIENVENIDA5", description: "5 € off orders of 30 € or more", kind: "fixed", amount: 5, minSubtotal: 30 },
  { code: "CAFE10", description: "10 % off coffee", kind: "percentCoffee", amount: 10 },
  { code: "VERANO25", description: "25 % off everything (summer campaign)", kind: "percent", amount: 25, expires: "2026-09-30" },
];

const round = (n: number) => Math.round(n * 100) / 100;
const subtotalOf = (lines: readonly Line[]) => round(lines.reduce((sum, l) => sum + l.lineTotal, 0));

export function findCoupon(codeInput: unknown): Coupon {
  if (typeof codeInput !== "string" || !codeInput.trim()) throw new ShopError("`code` must be a non-empty string.");
  const code = codeInput.trim().toUpperCase();
  const coupon = COUPONS.find((c) => c.code === code);
  if (!coupon) throw new ShopError(`Unknown coupon code "${codeInput.trim()}".`);
  return coupon;
}

/** Why the coupon does not apply to these lines at `now`, or null when it does. */
export function couponProblem(
  coupon: Coupon,
  lines: readonly Line[],
  categoryOf: (sku: string) => Category,
  now: number,
): CouponProblem | null {
  if (coupon.expires && new Date(now).toISOString().slice(0, 10) > coupon.expires) {
    return { reason: "expired", message: `Coupon ${coupon.code} expired on ${coupon.expires}.` };
  }
  const subtotal = subtotalOf(lines);
  if (coupon.minSubtotal !== undefined && subtotal < coupon.minSubtotal) {
    return {
      reason: "minSubtotal",
      message: `${coupon.code} needs a subtotal of at least ${coupon.minSubtotal} €; the cart has ${subtotal.toFixed(2)} €. Add ${(coupon.minSubtotal - subtotal).toFixed(2)} € more.`,
    };
  }
  if (coupon.kind === "percentCoffee" && !lines.some((l) => categoryOf(l.sku) === "coffee")) {
    return { reason: "noCoffee", message: `${coupon.code} only applies to coffee and the cart has none.` };
  }
  return null;
}

/** Discount in EUR, rounded to cents and never above the subtotal. */
export function couponDiscount(coupon: Coupon, lines: readonly Line[], categoryOf: (sku: string) => Category): number {
  const subtotal = subtotalOf(lines);
  const base =
    coupon.kind === "percentCoffee" ? subtotalOf(lines.filter((l) => categoryOf(l.sku) === "coffee")) : subtotal;
  const discount = coupon.kind === "fixed" ? coupon.amount : (base * coupon.amount) / 100;
  return Math.min(round(discount), subtotal);
}
