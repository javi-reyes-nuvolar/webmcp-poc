import { beforeEach, describe, expect, it, vi } from "vitest";

let traced: typeof import("./traced").traced;
let log: typeof import("../lib/agentLog");

beforeEach(async () => {
  vi.resetModules();
  ({ traced } = await import("./traced"));
  log = await import("../lib/agentLog");
});

const options = { signal: new AbortController().signal };

describe("traced", () => {
  it("logs a successful call and returns its result", async () => {
    const run = traced("get_cart", () => ({ total: 0 }));
    await expect(run({}, options)).resolves.toEqual({ total: 0 });
    expect(log.getEntries()[0]).toMatchObject({ tool: "get_cart", status: "ok", output: '{"total":0}' });
  });

  it("logs a failed call and rethrows the error", async () => {
    const run = traced("apply_coupon", () => {
      throw new Error("Unknown coupon code \"X\".");
    });
    await expect(run({ code: "X" }, options)).rejects.toThrow("Unknown coupon code");
    expect(log.getEntries()[0]).toMatchObject({ status: "error", output: 'Unknown coupon code "X".' });
  });

  it("stays pending while the call waits", async () => {
    let release = () => {};
    const run = traced("checkout", () => new Promise<string>((resolve) => (release = () => resolve("DEMO-0001"))));
    const result = run({}, options);
    await Promise.resolve();
    expect(log.getEntries().filter(log.isCall)[0].status).toBe("pending");
    release();
    await result;
    expect(log.getEntries().filter(log.isCall)[0].status).toBe("ok");
  });
});
