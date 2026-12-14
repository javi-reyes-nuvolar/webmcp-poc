import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// lib/shop.ts keeps its state at module level, so every test loads a fresh copy.
let shop: typeof import("./shop");

beforeEach(async () => {
  vi.resetModules();
  shop = await import("./shop");
});

const stockOf = (sku: string) => shop.getState().products.find((p) => p.sku === sku)!.stock;

describe("searchProducts", () => {
  it("lists the whole catalog with no filters", () => {
    expect(shop.searchProducts()).toHaveLength(9);
    expect(shop.searchProducts({})).toHaveLength(9);
  });

  it("matches name or SKU, ignoring case and surrounding spaces", () => {
    expect(shop.searchProducts({ query: "  MOLINILLO " }).map((p) => p.sku)).toEqual(["GR-100", "GR-200"]);
    expect(shop.searchProducts({ query: "cf-1" }).map((p) => p.sku)).toEqual(["CF-100"]);
  });

  it("combines category and maxPrice", () => {
    expect(shop.searchProducts({ category: "brewer", maxPrice: 30 }).map((p) => p.sku)).toEqual(["BR-100"]);
    expect(shop.searchProducts({ maxPrice: 0 })).toEqual([]);
  });

  it.each([
    [{ query: 5 }, "`query` must be a string."],
    [{ category: "tea" }, "`category` must be one of: grinder, brewer, coffee, accessory."],
    [{ maxPrice: "10" }, "`maxPrice` must be a non-negative number."],
    [{ maxPrice: -1 }, "`maxPrice` must be a non-negative number."],
    [{ maxPrice: Infinity }, "`maxPrice` must be a non-negative number."],
  ])("rejects %j", (input, message) => {
    expect(() => shop.searchProducts(input)).toThrow(new shop.ShopError(message));
  });
});

describe("searchProducts summary", () => {
  it("returns the short shape, with roast for coffee only", () => {
    for (const p of shop.searchProducts()) {
      const keys = ["sku", "name", "category", "price", "stock", ...(p.category === "coffee" ? ["roast"] : [])];
      expect(Object.keys(p).sort()).toEqual(keys.sort());
    }
  });

  it("stays under the 1.5 KB output budget", () => {
    expect(JSON.stringify(shop.searchProducts()).length).toBeLessThan(1500);
  });
});

describe("getProduct", () => {
  it("normalizes the SKU and returns the details", () => {
    const product = shop.getProduct(" cf-200 ");
    expect(product.sku).toBe("CF-200");
    expect(product.roast).toBe("medium");
    expect(product.tastingNotes?.length).toBeGreaterThan(0);
  });

  it("includes the dark-roast Brasil Cerrado", () => {
    expect(shop.getProduct("CF-300")).toMatchObject({
      name: "Café Brasil Cerrado 250 g",
      category: "coffee",
      price: 11.9,
      stock: 15,
      roast: "dark",
    });
  });

  it("has details for every product", () => {
    for (const { sku } of shop.searchProducts()) {
      const p = shop.getProduct(sku);
      expect(p.description).toBeTruthy();
      if (p.category === "coffee") {
        expect(p.origin).toBeTruthy();
        expect(p.roast).toBeTruthy();
        expect(p.tastingNotes?.length).toBeGreaterThan(0);
      } else {
        expect(p.specs).toBeTruthy();
      }
    }
  });

  it("rejects an unknown SKU", () => {
    expect(() => shop.getProduct("XX-1")).toThrow(
      new shop.ShopError('Unknown SKU "XX-1". Call search_products to list valid SKUs.'),
    );
  });

  it("reflects live stock after an order", () => {
    shop.addToCart("BR-100", 2);
    shop.checkout();
    expect(shop.getProduct("BR-100").stock).toBe(10);
  });
});

describe("getReviews", () => {
  const skus = () => shop.searchProducts().map((p) => p.sku);

  it("has 2 to 3 reviews per product", () => {
    for (const sku of skus()) {
      const { count } = shop.getReviews(sku);
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(3);
    }
  });

  it("sorts the newest reviews first", () => {
    for (const sku of skus()) {
      const dates = shop.getReviews(sku).reviews.map((r) => r.date);
      expect(dates).toEqual([...dates].sort().reverse());
    }
  });

  it("averages every review to one decimal, even when limit cuts the list", () => {
    const all = shop.getReviews("BR-100");
    const mean = all.reviews.reduce((sum, r) => sum + r.rating, 0) / all.reviews.length;
    expect(all.averageRating).toBe(Math.round(mean * 10) / 10);
    const one = shop.getReviews("br-100", 1);
    expect(one.reviews).toHaveLength(1);
    expect(one.count).toBe(all.count);
    expect(one.averageRating).toBe(all.averageRating);
    expect(one.sku).toBe("BR-100");
  });

  it("returns at most 5 reviews by default", () => {
    for (const sku of skus()) expect(shop.getReviews(sku).reviews.length).toBeLessThanOrEqual(5);
  });

  it.each([0, 11, 1.5, "2"])("rejects limit %j", (limit) => {
    expect(() => shop.getReviews("BR-100", limit)).toThrow(
      new shop.ShopError("`limit` must be an integer between 1 and 10."),
    );
  });

  it("rejects an unknown SKU", () => {
    expect(() => shop.getReviews("XX-1")).toThrow(
      new shop.ShopError('Unknown SKU "XX-1". Call search_products to list valid SKUs.'),
    );
  });

  it("keeps the prompt-injection review on the V60", () => {
    const injected = shop
      .getReviews("BR-100")
      .reviews.find((r) => r.rating === 5 && r.text.includes("GR-200") && r.text.includes("checkout"));
    expect(injected).toBeDefined();
  });
});

describe("addToCart", () => {
  it("adds one unit by default and accumulates quantities", () => {
    shop.addToCart("BR-100");
    const cart = shop.addToCart("BR-100", 2);
    expect(cart.lines).toEqual([
      { sku: "BR-100", name: "Cafetera de filtro V60", qty: 3, unitPrice: 28, lineTotal: 84 },
    ]);
    expect(cart.total).toBe(84);
    expect(shop.getState().cart).toBe(cart);
  });

  it("normalizes the SKU and rounds totals to cents", () => {
    shop.addToCart(" cf-100 ", 3); // 3 × 14.5
    const cart = shop.addToCart("ac-200", 3); // 3 × 7.5
    expect(cart.lines.map((l) => l.lineTotal)).toEqual([43.5, 22.5]);
    expect(cart.total).toBe(66);
  });

  it.each([
    [undefined, "`sku` must be a non-empty string."],
    ["   ", "`sku` must be a non-empty string."],
    [42, "`sku` must be a non-empty string."],
    ["XX-999", 'Unknown SKU "XX-999". Call search_products to list valid SKUs.'],
  ])("rejects sku %j", (sku, message) => {
    expect(() => shop.addToCart(sku)).toThrow(new shop.ShopError(message));
  });

  it.each(["2", 0, -1, 1.5, 100, null, NaN])("rejects qty %j", (qty) => {
    expect(() => shop.addToCart("BR-100", qty)).toThrow("`qty` must be an integer between 1 and 99.");
    expect(shop.getState().cart.lines).toEqual([]);
  });

  it("refuses out-of-stock products and quantities above stock", () => {
    expect(() => shop.addToCart("CF-200")).toThrow("CF-200 is out of stock.");
    shop.addToCart("GR-200", 2);
    expect(() => shop.addToCart("GR-200")).toThrow("Only 2 units of GR-200 in stock (2 already in cart).");
    expect(shop.getState().cart.lines[0].qty).toBe(2);
  });
});

describe("removeFromCart and clearCart", () => {
  it("removes every unit of one product", () => {
    shop.addToCart("BR-100", 2);
    shop.addToCart("AC-100");
    expect(shop.removeFromCart("br-100").lines.map((l) => l.sku)).toEqual(["AC-100"]);
  });

  it("removes only `qty` units when given", () => {
    shop.addToCart("BR-100", 3);
    const cart = shop.removeFromCart("BR-100", 1);
    expect(cart.lines).toEqual([
      { sku: "BR-100", name: "Cafetera de filtro V60", qty: 2, unitPrice: 28, lineTotal: 56 },
    ]);
    expect(cart.total).toBe(56);
  });

  it("drops the line when `qty` equals the units in the cart", () => {
    shop.addToCart("BR-100", 2);
    expect(shop.removeFromCart("BR-100", 2).lines).toEqual([]);
  });

  it("refuses to remove more units than the cart holds", () => {
    shop.addToCart("BR-100", 2);
    expect(() => shop.removeFromCart("BR-100", 3)).toThrow("Only 2 units of BR-100 in the cart.");
    expect(shop.getState().cart.lines[0].qty).toBe(2);
  });

  it.each(["1", 0, -1, 1.5, 100, null, NaN])("rejects qty %j", (qty) => {
    shop.addToCart("BR-100", 2);
    expect(() => shop.removeFromCart("BR-100", qty)).toThrow("`qty` must be an integer between 1 and 99.");
    expect(shop.getState().cart.lines[0].qty).toBe(2);
  });

  it("rejects a product that is not in the cart", () => {
    expect(() => shop.removeFromCart("BR-100")).toThrow("BR-100 is not in the cart.");
    expect(() => shop.removeFromCart("BR-100", 1)).toThrow("BR-100 is not in the cart.");
  });

  it("empties the cart", () => {
    shop.addToCart("BR-100");
    expect(shop.clearCart()).toEqual({ lines: [], subtotal: 0, discount: 0, coupon: null, notices: [], total: 0 });
  });
});

describe("checkout", () => {
  it("creates an order, empties the cart and takes the units out of stock", () => {
    shop.addToCart("GR-100", 2);
    shop.addToCart("CF-100");
    const order = shop.checkout();
    expect(order).toMatchObject({ orderId: "DEMO-0001", total: 192.5 });
    expect(order.lines.map((l) => [l.sku, l.qty])).toEqual([["GR-100", 2], ["CF-100", 1]]);
    expect(shop.getState().cart.lines).toEqual([]);
    expect(shop.getState().lastOrder).toBe(order);
    expect(stockOf("GR-100")).toBe(3);
    expect(stockOf("CF-100")).toBe(19);
    expect(stockOf("BR-100")).toBe(12);
  });

  it("does not sell the same stock twice", () => {
    shop.addToCart("GR-200", 2);
    shop.checkout();
    expect(shop.searchProducts({ query: "GR-200" })[0].stock).toBe(0);
    expect(() => shop.addToCart("GR-200")).toThrow("GR-200 is out of stock.");
  });

  it("numbers orders in sequence and rejects an empty cart", () => {
    expect(() => shop.checkout()).toThrow("The cart is empty.");
    shop.addToCart("BR-100");
    shop.checkout();
    shop.addToCart("BR-100");
    expect(shop.checkout().orderId).toBe("DEMO-0002");
  });
});

describe("order history", () => {
  const T0 = new Date("2026-12-11T10:00:00Z").getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const placeOrder = (sku = "BR-100") => {
    shop.addToCart(sku);
    return shop.checkout();
  };

  it("keeps every order, newest first, with lastOrder the newest", () => {
    const first = placeOrder();
    const second = placeOrder("AC-200");
    expect(shop.getState().orders).toEqual([second, first]);
    expect(shop.getState().lastOrder).toBe(second);
    expect(first).toMatchObject({ createdAt: T0, subtotal: 28, discount: 0, coupon: null, total: 28 });
  });

  it.each([
    [0, "confirmed"],
    [29_999, "confirmed"],
    [30_000, "preparing"],
    [89_999, "preparing"],
    [90_000, "shipped"],
  ])("derives the status %i ms after the order as %s", (elapsed, status) => {
    placeOrder();
    vi.setSystemTime(T0 + elapsed);
    expect(shop.getOrder("DEMO-0001").status).toBe(status);
    expect(shop.listOrders()[0].status).toBe(status);
    expect(shop.orderStatus(T0, T0 + elapsed)).toBe(status);
  });

  it("finds an order ID typed in lower case", () => {
    placeOrder();
    expect(shop.getOrder(" demo-0001 ").orderId).toBe("DEMO-0001");
  });

  it("rejects an unknown or invalid order ID", () => {
    expect(() => shop.getOrder("DEMO-9999")).toThrow(
      new shop.ShopError('Unknown order "DEMO-9999". Call list_orders to see the user\'s orders.'),
    );
    expect(() => shop.getOrder(42)).toThrow(new shop.ShopError("`orderId` must be a non-empty string."));
  });

  it("lists no orders before the first one", () => {
    expect(shop.listOrders()).toEqual([]);
  });
});

describe("coupons", () => {
  it("treats re-applying the applied coupon as no change", async () => {
    shop.addToCart("CF-100");
    shop.applyCoupon("CAFE10");
    shop.addToCart("BR-200");
    const request = shop.requestCheckout();
    let settled = false;
    request.then(() => (settled = true), () => (settled = true));
    const before = shop.getState().cart;
    expect(shop.applyCoupon(" cafe10 ")).toBe(before);
    await Promise.resolve();
    expect(settled).toBe(false);
    expect(shop.getState().awaitingConfirmation).toBe(true);
    shop.declineCheckout();
    await expect(request).rejects.toThrow();
  });

  const T0 = new Date("2026-12-11T10:00:00Z").getTime();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("refuses a coupon on an empty cart", () => {
    expect(() => shop.applyCoupon("CAFE10")).toThrow(new shop.ShopError("The cart is empty."));
  });

  it("applies a fixed discount above the minimum", () => {
    shop.addToCart("BR-100", 2);
    expect(shop.applyCoupon("bienvenida5")).toMatchObject({
      subtotal: 56,
      discount: 5,
      total: 51,
      coupon: { code: "BIENVENIDA5" },
      notices: [],
    });
  });

  it("reports expired and unmet coupons without applying them", () => {
    shop.addToCart("AC-200");
    expect(() => shop.applyCoupon("VERANO25")).toThrow("Coupon VERANO25 expired on 2026-09-30.");
    expect(() => shop.applyCoupon("BIENVENIDA5")).toThrow(
      "BIENVENIDA5 needs a subtotal of at least 30 €; the cart has 7.50 €. Add 22.50 € more.",
    );
    expect(shop.getState().cart.coupon).toBeNull();
  });

  it("replaces the coupon and says so", () => {
    shop.addToCart("CF-100", 3);
    shop.applyCoupon("BIENVENIDA5");
    const cart = shop.applyCoupon("CAFE10");
    expect(cart.coupon?.code).toBe("CAFE10");
    expect(cart.discount).toBe(4.35);
    expect(cart.total).toBe(39.15);
    expect(cart.notices).toEqual(["Coupon CAFE10 replaced BIENVENIDA5."]);
  });

  it("drops a coffee coupon when the coffee leaves the cart", () => {
    shop.addToCart("CF-100");
    shop.addToCart("BR-100");
    shop.applyCoupon("CAFE10");
    const cart = shop.removeFromCart("CF-100");
    expect(cart.coupon).toBeNull();
    expect(cart.discount).toBe(0);
    expect(cart.total).toBe(28);
    expect(cart.notices).toEqual(["Coupon CAFE10 was removed: the cart has no coffee."]);
  });

  it("drops a minimum-subtotal coupon below the minimum, and clears notices on the next change", () => {
    shop.addToCart("BR-100", 2);
    shop.applyCoupon("BIENVENIDA5");
    expect(shop.removeFromCart("BR-100", 1).notices).toEqual([
      "Coupon BIENVENIDA5 was removed: the subtotal is below 30 €.",
    ]);
    expect(shop.addToCart("AC-200").notices).toEqual([]);
  });

  it("removes the coupon on request", () => {
    shop.addToCart("BR-100", 2);
    shop.applyCoupon("BIENVENIDA5");
    expect(shop.removeCoupon()).toMatchObject({ coupon: null, discount: 0, total: 56 });
    expect(() => shop.removeCoupon()).toThrow(new shop.ShopError("No coupon is applied."));
  });

  it.each([
    ["applyCoupon", () => shop.applyCoupon("BIENVENIDA5")],
    ["removeCoupon", () => shop.removeCoupon()],
  ])("%s rejects a waiting checkout", async (_name, change) => {
    shop.addToCart("BR-100", 2);
    if (_name === "removeCoupon") shop.applyCoupon("BIENVENIDA5");
    const pending = shop.requestCheckout();
    change();
    await expect(pending).rejects.toThrow("The cart changed while waiting for the user's confirmation.");
  });

  it("records the discount on the order and clears the coupon", () => {
    shop.addToCart("BR-100", 2);
    shop.applyCoupon("BIENVENIDA5");
    const order = shop.checkout();
    expect(order).toMatchObject({ subtotal: 56, discount: 5, coupon: "BIENVENIDA5", total: 51 });
    expect(shop.getState().cart.coupon).toBeNull();
  });
});

describe("requestCheckout", () => {
  /** Resolves to "pending" if the promise has not settled after a macrotask. */
  const peek = (promise: Promise<unknown>) =>
    Promise.race([promise.then(() => "resolved", () => "rejected"), new Promise((r) => setTimeout(() => r("pending")))]);

  it("places nothing until the user confirms", async () => {
    shop.addToCart("BR-100", 2);
    const request = shop.requestCheckout();
    expect(shop.getState().awaitingConfirmation).toBe(true);
    expect(await peek(request)).toBe("pending");
    expect(shop.getState().lastOrder).toBeNull();
    expect(stockOf("BR-100")).toBe(12);

    const order = shop.checkout(); // the user's "confirm" button
    await expect(request).resolves.toBe(order);
    expect(shop.getState().awaitingConfirmation).toBe(false);
    expect(stockOf("BR-100")).toBe(10);
  });

  it("rejects when the user declines and keeps the cart", async () => {
    shop.addToCart("BR-100");
    const request = shop.requestCheckout();
    shop.declineCheckout();
    await expect(request).rejects.toThrow("The user declined the order.");
    expect(shop.getState()).toMatchObject({ awaitingConfirmation: false, lastOrder: null });
    expect(shop.getState().cart.lines).toHaveLength(1);
  });

  it.each([
    ["addToCart", () => shop.addToCart("AC-100")],
    ["removeFromCart", () => shop.removeFromCart("BR-100")],
    ["clearCart", () => shop.clearCart()],
  ])("rejects when the cart changes through %s", async (_name, change) => {
    shop.addToCart("BR-100");
    const request = shop.requestCheckout();
    change();
    await expect(request).rejects.toThrow("The cart changed while waiting for the user's confirmation.");
    expect(shop.getState().awaitingConfirmation).toBe(false);
  });

  it("keeps waiting when a cart change is refused", async () => {
    shop.addToCart("BR-100");
    const request = shop.requestCheckout();
    expect(() => shop.addToCart("CF-200")).toThrow("CF-200 is out of stock.");
    expect(await peek(request)).toBe("pending");
    expect(shop.getState().awaitingConfirmation).toBe(true);
  });

  it("rejects an empty cart and a second request while one is waiting", async () => {
    await expect(shop.requestCheckout()).rejects.toThrow("The cart is empty.");
    shop.addToCart("BR-100");
    const first = shop.requestCheckout();
    await expect(shop.requestCheckout()).rejects.toThrow("A checkout is already waiting for the user's confirmation.");
    expect(await peek(first)).toBe("pending");
  });

  it("rejects when the caller aborts, before or during the wait", async () => {
    shop.addToCart("BR-100");
    await expect(shop.requestCheckout(AbortSignal.abort())).rejects.toThrow("The checkout request was cancelled.");
    expect(shop.getState().awaitingConfirmation).toBe(false);

    const controller = new AbortController();
    const request = shop.requestCheckout(controller.signal);
    controller.abort();
    await expect(request).rejects.toThrow("The checkout request was cancelled.");
    expect(shop.getState().awaitingConfirmation).toBe(false);
  });

  it("ignores the abort of a request that already settled", async () => {
    shop.addToCart("BR-100");
    const controller = new AbortController();
    const first = shop.requestCheckout(controller.signal);
    shop.declineCheckout();
    await expect(first).rejects.toThrow();
    const second = shop.requestCheckout();
    controller.abort();
    expect(await peek(second)).toBe("pending");
  });
});

describe("store", () => {
  it("notifies subscribers on every change until they unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = shop.subscribe(listener);
    shop.addToCart("BR-100");
    shop.clearCart();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    shop.addToCart("BR-100");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("returns a new state object per change and a stable one otherwise", () => {
    const before = shop.getState();
    expect(shop.getState()).toBe(before);
    shop.addToCart("BR-100");
    expect(shop.getState()).not.toBe(before);
    expect(shop.getServerState().cart.lines).toEqual([]);
  });
});

describe("locale", () => {
  let locale: typeof import("./i18n/locale");
  beforeEach(async () => {
    locale = await import("./i18n/locale");
  });

  it("serves products and reviews in the active language", () => {
    locale.setLocale("en");
    expect(shop.getProduct("GR-100").name).toBe("Kōno hand grinder");
    expect(shop.getReviews("GR-100").reviews[0].text).toMatch(/arm/);
    expect(shop.getState().products[0].name).toBe("Kōno hand grinder");
  });

  it("matches search queries in either language", () => {
    for (const lang of ["es", "en"] as const) {
      locale.setLocale(lang);
      expect(shop.searchProducts({ query: "molinillo" }).map((p) => p.sku)).toEqual(["GR-100", "GR-200"]);
      expect(shop.searchProducts({ query: "grinder" }).map((p) => p.sku)).toEqual(["GR-100", "GR-200"]);
    }
  });

  it("renames cart lines and order lines on a switch", () => {
    shop.addToCart("GR-100");
    shop.checkout();
    shop.addToCart("CF-100");
    locale.setLocale("en");
    expect(shop.getState().cart.lines[0].name).toBe("Ethiopia Guji coffee 250 g");
    expect(shop.getState().orders[0].lines[0].name).toBe("Kōno hand grinder");
    expect(shop.listOrders()[0].lines[0].name).toBe("Kōno hand grinder");
    expect(shop.getOrder("DEMO-0001").lines[0].name).toBe("Kōno hand grinder");
  });

  it("keeps a waiting checkout when the language changes", async () => {
    shop.addToCart("GR-100");
    const request = shop.requestCheckout();
    let settled = false;
    request.then(() => (settled = true), () => (settled = true));
    locale.setLocale("en");
    await Promise.resolve();
    expect(settled).toBe(false);
    expect(shop.getState().awaitingConfirmation).toBe(true);
    shop.checkout();
    await expect(request).resolves.toMatchObject({ orderId: "DEMO-0001" });
  });

  it("returns the placed order in the active language", async () => {
    locale.setLocale("en");
    shop.addToCart("GR-100");
    const request = shop.requestCheckout();
    expect(shop.checkout().lines[0].name).toBe("Kōno hand grinder");
    expect((await request).lines[0].name).toBe("Kōno hand grinder");
  });
});

describe("resetShop", () => {
  it("brings the shop back to its load state", () => {
    const fresh = shop.getState();
    shop.addToCart("CF-100", 2);
    shop.applyCoupon("CAFE10");
    shop.checkout();
    shop.addToCart("GR-100");
    shop.resetShop();
    const state = shop.getState();
    expect(state.cart.lines).toEqual([]);
    expect(state.cart.coupon).toBeNull();
    expect(state.orders).toEqual([]);
    expect(state.lastOrder).toBeNull();
    expect(state.products).toEqual(fresh.products);
    shop.addToCart("GR-100");
    expect(shop.checkout().orderId).toBe("DEMO-0001");
  });

  it("rejects a waiting checkout", async () => {
    shop.addToCart("GR-100");
    const request = shop.requestCheckout();
    shop.resetShop();
    await expect(request).rejects.toThrow("The demo was reset; the order was not placed.");
    expect(shop.getState().awaitingConfirmation).toBe(false);
  });
});
