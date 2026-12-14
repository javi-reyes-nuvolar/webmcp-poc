import { afterEach, describe, expect, it, vi } from "vitest";
import { PAGES, requirePage, waitForPath } from "./pages";
import { ShopError } from "../lib/errors";

describe("requirePage", () => {
  it("maps page names to paths, ignoring case and spaces", () => {
    expect(requirePage("shop")).toBe("/");
    expect(requirePage(" Orders ")).toBe("/pedidos");
    expect(requirePage("cart")).toBe("/carrito");
  });

  it.each(["checkout", "", 3, undefined])("rejects %j", (input) => {
    expect(() => requirePage(input)).toThrow(new ShopError("`page` must be one of: shop, orders, cart."));
  });

  it("lists every page", () => {
    expect(Object.keys(PAGES)).toEqual(["shop", "orders", "cart"]);
  });
});

describe("waitForPath", () => {
  afterEach(() => vi.useRealTimers());

  it("resolves once the app arrives at the path, and stops listening", async () => {
    vi.useFakeTimers();
    const waiters = new Set<(path: string) => void>();
    const done = waitForPath(waiters, "/pedidos", 3000);
    waiters.forEach((w) => w("/"));
    waiters.forEach((w) => w("/pedidos"));
    await vi.runAllTimersAsync();
    await expect(done).resolves.toBe("Opened /pedidos. The tool list changed: list the tools again.");
    expect(waiters.size).toBe(0);
  });

  it("rejects with a ShopError when navigation does not finish in time", async () => {
    vi.useFakeTimers();
    const waiters = new Set<(path: string) => void>();
    const done = waitForPath(waiters, "/pedidos", 3000);
    const check = expect(done).rejects.toThrow(new ShopError("Navigation to /pedidos did not finish in 3 s. Call open_page again."));
    await vi.advanceTimersByTimeAsync(3000);
    await check;
    expect(waiters.size).toBe(0);
  });
});
