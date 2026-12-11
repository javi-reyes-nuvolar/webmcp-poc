import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Both modules keep state at module level: load fresh copies per test. They
// share one registry, so `shop` is the instance `toolSync` reads.
let sync: typeof import("./toolSync");
let shop: typeof import("../lib/shop");

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  sync = await import("./toolSync");
  shop = await import("../lib/shop");
});
afterEach(() => {
  vi.useRealTimers();
});

/** "pending" unless the promise settled within the microtasks already queued. */
const peek = async (promise: Promise<unknown>) => {
  let done = false;
  void promise.then(() => (done = true));
  await Promise.resolve();
  await Promise.resolve();
  return done ? "settled" : "pending";
};

describe("settled", () => {
  it("answers at once when the page has no state-dependent tools", async () => {
    sync.setPageToolsMounted(false);
    expect(await peek(sync.settled(1))).toBe("settled");
  });

  it("waits until the published tool list matches the state", async () => {
    sync.setPageToolsMounted(true);
    sync.publishToolSync(sync.syncKeyOf(shop.getState()));
    shop.addToCart("BR-100");
    const result = sync.settled("done");
    expect(await peek(result)).toBe("pending");
    sync.publishToolSync(null);
    expect(await peek(result)).toBe("pending");
    sync.publishToolSync(sync.syncKeyOf(shop.getState()));
    await expect(result).resolves.toBe("done");
  });

  it("gives up waiting after 2 seconds", async () => {
    sync.setPageToolsMounted(true);
    const result = sync.settled("late");
    vi.advanceTimersByTime(1999);
    expect(await peek(result)).toBe("pending");
    vi.advanceTimersByTime(1);
    await expect(result).resolves.toBe("late");
  });

  it("stops waiting when the page tools unmount", async () => {
    sync.setPageToolsMounted(true);
    const result = sync.settled("left");
    sync.setPageToolsMounted(false);
    await expect(result).resolves.toBe("left");
  });
});

describe("syncKeyOf", () => {
  it("builds the same key from the rendered props as from the state", () => {
    expect(sync.syncKey(true, false)).toBe(sync.syncKeyOf(shop.getState()));
    shop.addToCart("BR-100", 2);
    shop.applyCoupon("BIENVENIDA5");
    expect(sync.syncKey(false, true)).toBe(sync.syncKeyOf(shop.getState()));
    expect(sync.syncKey(false, false)).not.toBe(sync.syncKeyOf(shop.getState()));
  });

  it("changes when a coupon is applied or removed", () => {
    shop.addToCart("BR-100", 2);
    const withoutCoupon = sync.syncKeyOf(shop.getState());
    shop.applyCoupon("BIENVENIDA5");
    expect(sync.syncKeyOf(shop.getState())).not.toBe(withoutCoupon);
    shop.removeCoupon();
    expect(sync.syncKeyOf(shop.getState())).toBe(withoutCoupon);
  });

  it("changes when the cart goes from empty to not empty", () => {
    const empty = sync.syncKeyOf(shop.getState());
    shop.addToCart("BR-100");
    expect(sync.syncKeyOf(shop.getState())).not.toBe(empty);
  });
});
