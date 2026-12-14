// Single application service. The UI buttons, the WebMCP tools and any test
// all go through these functions, so validation and business rules live in
// exactly one place. Inputs are typed `unknown` on purpose: WebMCP does not
// enforce `inputSchema`, so an agent can send anything.

import { CATALOG, CATEGORIES, type Category, type Product, type ProductSummary } from "./catalog";
import { couponDiscount, couponProblem, findCoupon, type Coupon, type CouponProblem } from "./coupons";
import { ShopError } from "./errors";
import { REVIEWS, type Review } from "./reviews";
import { PRODUCTS_EN, localizeProduct, localizeReview } from "./i18n/catalog-en";
import { getLocale, subscribe as subscribeLocale, type Locale } from "./i18n/locale";

export type { Category, Product, ProductSummary, Roast } from "./catalog";
export type { Review } from "./reviews";
export { ShopError } from "./errors";

export type CartLine = { sku: string; name: string; qty: number; unitPrice: number; lineTotal: number };
export type Cart = {
  lines: CartLine[];
  subtotal: number;
  discount: number;
  coupon: { code: string; description: string } | null;
  /** What the latest cart change did on its own, e.g. a coupon dropped. Replaced on every change. */
  notices: string[];
  /** Amount to pay: subtotal - discount. */
  total: number;
};
export type Order = {
  orderId: string;
  /** Epoch milliseconds. */
  createdAt: number;
  lines: CartLine[];
  subtotal: number;
  discount: number;
  /** Code of the coupon used, if any. */
  coupon: string | null;
  total: number;
};
export type OrderStatus = "confirmed" | "preparing" | "shipped";
export type OrderView = Order & { status: OrderStatus };
export type ShopState = {
  /** Catalog with live stock: it goes down when an order is placed. */
  products: readonly Product[];
  cart: Cart;
  /** Every order placed in this tab, newest first. */
  orders: readonly Order[];
  /** Same as `orders[0] ?? null`. */
  lastOrder: Order | null;
  /** True while an agent's checkout request waits for the user's answer. */
  awaitingConfirmation: boolean;
};

type PendingCheckout = { resolve: (order: Order) => void; reject: (error: ShopError) => void };

const EMPTY_CART: Cart = { lines: [], subtotal: 0, discount: 0, coupon: null, notices: [], total: 0 };
const INITIAL_STATE: ShopState = {
  products: CATALOG,
  cart: EMPTY_CART,
  orders: [],
  lastOrder: null,
  awaitingConfirmation: false,
};

let products: readonly Product[] = CATALOG;
let quantities = new Map<string, number>();
let pending: PendingCheckout | null = null;
let orders: readonly Order[] = [];
let coupon: Coupon | null = null;
let notices: string[] = [];
let state: ShopState = INITIAL_STATE;
let orderCounter = 0;
const listeners = new Set<() => void>();

const round = (n: number) => Math.round(n * 100) / 100;

const categoryOf = (sku: string): Category => products.find((p) => p.sku === sku)!.category;

function buildLines(): CartLine[] {
  const lines: CartLine[] = [];
  for (const [sku, qty] of quantities) {
    const product = products.find((p) => p.sku === sku)!;
    lines.push({ sku, name: product.name, qty, unitPrice: product.price, lineTotal: round(product.price * qty) });
  }
  return lines;
}

function buildCart(): Cart {
  const lines = buildLines();
  const subtotal = round(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  const discount = coupon ? couponDiscount(coupon, lines, categoryOf) : 0;
  return {
    lines,
    subtotal,
    discount,
    coupon: coupon && { code: coupon.code, description: coupon.description },
    notices,
    total: round(subtotal - discount),
  };
}

// --- language ------------------------------------------------------------
// Data is kept in Spanish; what the UI and the tools see is localised here.

const lineName = (sku: string, locale: Locale) =>
  locale === "en" ? PRODUCTS_EN[sku].name : CATALOG.find((p) => p.sku === sku)!.name;

const localizeLines = (lines: CartLine[], locale: Locale) => lines.map((l) => ({ ...l, name: lineName(l.sku, locale) }));

// Stored data is Spanish already, so Spanish returns the same objects.
function localizeOrder<T extends Order>(order: T, locale: Locale): T {
  return locale === "es" ? order : { ...order, lines: localizeLines(order.lines, locale) };
}

function commit() {
  const locale = getLocale();
  const cart = quantities.size || notices.length ? buildCart() : EMPTY_CART;
  const localOrders = orders.map((o) => localizeOrder(o, locale));
  state = {
    products: locale === "es" ? products : products.map((p) => localizeProduct(p, locale)),
    cart: locale === "es" ? cart : { ...cart, lines: localizeLines(cart.lines, locale) },
    orders: localOrders,
    lastOrder: localOrders[0] ?? null,
    awaitingConfirmation: pending !== null,
  };
  listeners.forEach((listener) => listener());
}

/** Rejects the waiting checkout request, if any. The caller commits. */
function rejectPending(reason: string) {
  if (!pending) return;
  const { reject } = pending;
  pending = null;
  reject(new ShopError(reason));
}

function requireSku(value: unknown): Product {
  if (typeof value !== "string" || !value.trim()) throw new ShopError("`sku` must be a non-empty string.");
  const product = products.find((p) => p.sku === value.trim().toUpperCase());
  if (!product) throw new ShopError(`Unknown SKU "${value}". Call search_products to list valid SKUs.`);
  return product;
}

function requireQty(value: unknown): number {
  const qty = value === undefined ? 1 : value;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > 99) {
    throw new ShopError("`qty` must be an integer between 1 and 99.");
  }
  return qty;
}

// --- store wiring for useSyncExternalStore ---------------------------------

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const getState = () => state;
export const getServerState = () => INITIAL_STATE;

// --- actions ---------------------------------------------------------------

export function searchProducts(input: { query?: unknown; category?: unknown; maxPrice?: unknown } = {}): ProductSummary[] {
  const { query, category, maxPrice } = input;
  if (query !== undefined && typeof query !== "string") throw new ShopError("`query` must be a string.");
  if (category !== undefined && !CATEGORIES.includes(category as Category)) {
    throw new ShopError(`\`category\` must be one of: ${CATEGORIES.join(", ")}.`);
  }
  if (maxPrice !== undefined && (typeof maxPrice !== "number" || !Number.isFinite(maxPrice) || maxPrice < 0)) {
    throw new ShopError("`maxPrice` must be a non-negative number.");
  }
  const needle = query?.trim().toLowerCase();
  // Names match in both languages, whatever the page shows.
  const matches = (p: Product) =>
    [p.name, PRODUCTS_EN[p.sku].name, p.sku].some((text) => text.toLowerCase().includes(needle!));
  const locale = getLocale();
  return products
    .filter(
      (p) =>
        (!needle || matches(p)) &&
        (!category || p.category === category) &&
        (maxPrice === undefined || p.price <= maxPrice),
    )
    .map((p) => localizeProduct(p, locale))
    .map(({ sku, name, category, price, stock, roast }) => ({
      sku,
      name,
      category,
      price,
      stock,
      ...(roast ? { roast } : {}),
    }));
}

export type ReviewPage = { sku: string; averageRating: number; count: number; reviews: Review[] };

/** Newest reviews of one product, at most `limitInput` (default 5, max 10), with the average of all of them. */
export function getReviews(skuInput: unknown, limitInput?: unknown): ReviewPage {
  const product = requireSku(skuInput);
  const limit = limitInput === undefined ? 5 : limitInput;
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 10) {
    throw new ShopError("`limit` must be an integer between 1 and 10.");
  }
  const all = REVIEWS.filter((r) => r.sku === product.sku).sort((a, b) => b.date.localeCompare(a.date));
  const average = all.length ? all.reduce((sum, r) => sum + r.rating, 0) / all.length : 0;
  return {
    sku: product.sku,
    averageRating: Math.round(average * 10) / 10,
    count: all.length,
    reviews: all.slice(0, limit).map((r) => localizeReview(r, getLocale())),
  };
}

/** Full details of one product, with its live stock. */
export function getProduct(skuInput: unknown): Product {
  return localizeProduct(requireSku(skuInput), getLocale());
}

// Every cart change below rejects a waiting checkout request: the user must
// never confirm a cart that differs from the one the agent asked about.
const CART_CHANGED = "The cart changed while waiting for the user's confirmation. Call checkout again.";

const REMOVAL_NOTICE: Record<CouponProblem["reason"], (c: Coupon) => string> = {
  expired: (c) => `Coupon ${c.code} was removed: it expired on ${c.expires}.`,
  minSubtotal: (c) => `Coupon ${c.code} was removed: the subtotal is below ${c.minSubtotal} €.`,
  noCoffee: (c) => `Coupon ${c.code} was removed: the cart has no coffee.`,
};

/** Drops the applied coupon, with a notice, when the cart no longer qualifies for it. */
function revalidateCoupon() {
  if (!coupon) return;
  if (!quantities.size) {
    notices.push(`Coupon ${coupon.code} was removed: the cart is empty.`);
    coupon = null;
    return;
  }
  const problem = couponProblem(coupon, buildLines(), categoryOf, Date.now());
  if (problem) {
    notices.push(REMOVAL_NOTICE[problem.reason](coupon));
    coupon = null;
  }
}

/** Common tail of every cart change: new notices, coupon re-check, waiting checkout rejected, commit. */
function cartChanged(changeNotices: string[] = []) {
  notices = changeNotices;
  revalidateCoupon();
  rejectPending(CART_CHANGED);
  commit();
}

export function addToCart(skuInput: unknown, qtyInput?: unknown): Cart {
  const product = requireSku(skuInput);
  const qty = requireQty(qtyInput);
  const next = (quantities.get(product.sku) ?? 0) + qty;
  if (next > product.stock) {
    throw new ShopError(
      product.stock === 0
        ? `${product.sku} is out of stock.`
        : `Only ${product.stock} units of ${product.sku} in stock (${quantities.get(product.sku) ?? 0} already in cart).`,
    );
  }
  quantities = new Map(quantities).set(product.sku, next);
  cartChanged();
  return state.cart;
}

/** Removes `qtyInput` units of a product, or every unit when it is omitted. */
export function removeFromCart(skuInput: unknown, qtyInput?: unknown): Cart {
  const product = requireSku(skuInput);
  const current = quantities.get(product.sku);
  if (current === undefined) throw new ShopError(`${product.sku} is not in the cart.`);
  const qty = qtyInput === undefined ? current : requireQty(qtyInput);
  if (qty > current) throw new ShopError(`Only ${current} units of ${product.sku} in the cart.`);
  quantities = new Map(quantities);
  if (qty === current) quantities.delete(product.sku);
  else quantities.set(product.sku, current - qty);
  cartChanged();
  return state.cart;
}

export function clearCart(): Cart {
  quantities = new Map();
  cartChanged();
  return state.cart;
}

/** Applies a coupon, replacing the current one. The cart must qualify for it. */
export function applyCoupon(codeInput: unknown): Cart {
  if (!quantities.size) throw new ShopError("The cart is empty.");
  const next = findCoupon(codeInput);
  // Already applied: nothing changes, so a waiting checkout keeps waiting.
  if (coupon?.code === next.code) return state.cart;
  const problem = couponProblem(next, buildLines(), categoryOf, Date.now());
  if (problem) throw new ShopError(problem.message);
  const replaced = coupon && coupon.code !== next.code ? [`Coupon ${next.code} replaced ${coupon.code}.`] : [];
  coupon = next;
  cartChanged(replaced);
  return state.cart;
}

export function removeCoupon(): Cart {
  if (!coupon) throw new ShopError("No coupon is applied.");
  coupon = null;
  cartChanged();
  return state.cart;
}

/**
 * Demo checkout: no payment, it turns the cart into a fake order and takes
 * the ordered units out of stock. Calling it is the user's own decision (the
 * "place order" and "confirm" buttons); agents go through `requestCheckout`.
 */
export function checkout(): Order {
  if (!quantities.size) throw new ShopError("The cart is empty.");
  // Lines from buildLines keep the stored Spanish names; reads localise them.
  const { subtotal, discount, total } = state.cart;
  const lines = buildLines();
  const order: Order = {
    orderId: `DEMO-${String(++orderCounter).padStart(4, "0")}`,
    createdAt: Date.now(),
    lines,
    subtotal,
    discount,
    coupon: state.cart.coupon?.code ?? null,
    total,
  };
  orders = [order, ...orders];
  products = products.map((p) => (quantities.has(p.sku) ? { ...p, stock: p.stock - quantities.get(p.sku)! } : p));
  quantities = new Map();
  coupon = null;
  notices = [];
  const confirmed = pending;
  pending = null;
  commit();
  const placed = state.lastOrder!;
  confirmed?.resolve(placed);
  return placed;
}

/**
 * Checkout on behalf of an agent. It places nothing by itself: the page shows
 * a confirmation prompt and the promise settles only when the user accepts
 * (`checkout`) or declines (`declineCheckout`), or the cart changes meanwhile.
 * This is what enforces human approval; `consequentialHint` alone is a hint
 * the agent is free to ignore.
 */
export function requestCheckout(signal?: AbortSignal): Promise<Order> {
  if (!quantities.size) return Promise.reject(new ShopError("The cart is empty."));
  if (pending) return Promise.reject(new ShopError("A checkout is already waiting for the user's confirmation."));
  if (signal?.aborted) return Promise.reject(new ShopError("The checkout request was cancelled."));
  return new Promise<Order>((resolve, reject) => {
    const request: PendingCheckout = { resolve, reject };
    pending = request;
    signal?.addEventListener(
      "abort",
      () => {
        if (pending !== request) return;
        rejectPending("The checkout request was cancelled.");
        commit();
      },
      { once: true },
    );
    commit();
  });
}

export function declineCheckout() {
  if (!pending) return;
  rejectPending("The user declined the order. Do not call checkout again unless the user asks for it.");
  commit();
}

/**
 * Demo reset, for the agent panel: everything back to how the page loaded.
 * The language is kept. A waiting checkout is rejected, so the agent learns
 * why its order was not placed.
 */
export function resetShop() {
  rejectPending("The demo was reset; the order was not placed.");
  products = CATALOG;
  quantities = new Map();
  orders = [];
  coupon = null;
  notices = [];
  orderCounter = 0;
  commit();
}

// --- orders ------------------------------------------------------------------

/** Demo fulfilment: the status follows from the time since the order was placed. */
export function orderStatus(createdAt: number, now: number): OrderStatus {
  const elapsed = now - createdAt;
  if (elapsed < 30_000) return "confirmed";
  if (elapsed < 90_000) return "preparing";
  return "shipped";
}

const withStatus = (order: Order, now: number): OrderView => ({
  ...localizeOrder(order, getLocale()),
  status: orderStatus(order.createdAt, now),
});

export function listOrders(): OrderView[] {
  const now = Date.now();
  return orders.map((order) => withStatus(order, now));
}

export function getOrder(orderIdInput: unknown): OrderView {
  if (typeof orderIdInput !== "string" || !orderIdInput.trim()) {
    throw new ShopError("`orderId` must be a non-empty string.");
  }
  const orderId = orderIdInput.trim().toUpperCase();
  const order = orders.find((o) => o.orderId === orderId);
  if (!order) throw new ShopError(`Unknown order "${orderIdInput}". Call list_orders to see the user's orders.`);
  return withStatus(order, Date.now());
}

// A language switch re-renders the shop data but is not a cart change: a
// waiting checkout stays waiting.
subscribeLocale(commit);
