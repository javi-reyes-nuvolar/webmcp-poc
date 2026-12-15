import { beforeEach, describe, expect, it, vi } from "vitest";

let log: typeof import("./agentLog");

beforeEach(async () => {
  vi.resetModules();
  log = await import("./agentLog");
});

describe("agent activity log", () => {
  it("records a call as pending and then as done, newest first", () => {
    const finishFirst = log.startCall("search_products", {});
    log.startCall("get_cart", undefined);
    expect(log.getEntries().filter(log.isCall).map((e) => [e.tool, e.status])).toEqual([
      ["get_cart", "pending"],
      ["search_products", "pending"],
    ]);
    finishFirst({ ok: true, output: { products: [] } });
    const first = log.getEntries().filter(log.isCall)[1];
    expect(first).toMatchObject({ tool: "search_products", status: "ok", output: '{"products":[]}' });
    expect(first.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("records errors with their message", () => {
    log.startCall("apply_coupon", { code: "X" })({ ok: false, output: 'Unknown coupon code "X".' });
    expect(log.getEntries()[0]).toMatchObject({
      status: "error",
      input: '{"code":"X"}',
      output: 'Unknown coupon code "X".',
    });
  });

  it("keeps the latest 50 calls", () => {
    for (let i = 0; i < 55; i++) log.startCall(`tool_${i}`, {});
    expect(log.getEntries()).toHaveLength(50);
    expect(log.getEntries().filter(log.isCall)[0].tool).toBe("tool_54");
  });

  it("notifies subscribers and returns a stable snapshot between changes", () => {
    const listener = vi.fn();
    const unsubscribe = log.subscribe(listener);
    const before = log.getEntries();
    expect(log.getEntries()).toBe(before);
    log.startCall("get_cart", {});
    expect(listener).toHaveBeenCalledTimes(1);
    expect(log.getEntries()).not.toBe(before);
    unsubscribe();
    log.clearEntries();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(log.getEntries()).toEqual([]);
  });

  it("shows structuredContent results as their data", () => {
    log.startCall("get_product", { sku: "CF-300" })({
      ok: true,
      output: { content: [{ type: "text", text: "{}" }], structuredContent: { sku: "CF-300" } },
    });
    expect(log.getEntries().filter(log.isCall)[0].output).toBe('{"sku":"CF-300"}');
  });
});

describe("tool-list changes", () => {
  it("records a tools entry, newest first, and skips empty diffs", () => {
    log.startCall("get_cart", undefined);
    log.logToolChange(["checkout"], ["list_orders"]);
    log.logToolChange([], []);
    const [first, second] = log.getEntries();
    expect(first).toMatchObject({ kind: "tools", added: ["checkout"], removed: ["list_orders"] });
    expect(second).toMatchObject({ kind: "call", tool: "get_cart" });
    expect(log.getEntries()).toHaveLength(2);
  });
});

describe("onCallFinished", () => {
  it("fires only for successful calls", () => {
    const seen: string[] = [];
    const stop = log.onCallFinished((entry) => seen.push(entry.tool));
    log.startCall("add_to_cart", { sku: "GR-100" })({ ok: true, output: {} });
    log.startCall("add_to_cart", { sku: "XX" })({ ok: false, output: "Unknown SKU" });
    stop();
    log.startCall("get_cart", {})({ ok: true, output: {} });
    expect(seen).toEqual(["add_to_cart"]);
  });
});

describe("resetLog", () => {
  it("empties the log at once, keeps later calls and hides the reset's own fallout", () => {
    vi.useFakeTimers();
    try {
      const finishPending = log.startCall("checkout", {});
      log.resetLog();
      expect(log.getEntries()).toEqual([]);
      finishPending({ ok: false, output: "The demo was reset; the order was not placed." });
      log.logToolChange([], ["checkout"]);
      log.startCall("add_to_cart", { sku: "GR-100" });
      expect(log.getEntries().map((e) => e.kind)).toEqual(["call"]);
      vi.advanceTimersByTime(400);
      log.logToolChange(["checkout"], []);
      expect(log.getEntries().map((e) => e.kind)).toEqual(["tools", "call"]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("cancellations", () => {
  it("records a cancel entry, newest first, that is not a call", () => {
    log.startCall("get_cart", {});
    log.logCancel("checkout");
    const [first] = log.getEntries();
    expect(first).toMatchObject({ kind: "cancel", tool: "checkout" });
    expect(log.isCall(first)).toBe(false);
  });

  it("counts toward the 50-entry cap", () => {
    for (let i = 0; i < 60; i++) log.logCancel(`t${i}`);
    expect(log.getEntries()).toHaveLength(50);
    expect(log.getEntries()[0]).toMatchObject({ tool: "t59" });
  });
});
