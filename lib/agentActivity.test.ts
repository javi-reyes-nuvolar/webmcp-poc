import { describe, expect, it } from "vitest";
import { CANCELLED_MS, MIN_ACTIVE_MS, activityToast, msUntilChange, type ActivityEvent } from "./agentActivity";

const t0 = 1_000_000;
const active: ActivityEvent = { kind: "active", tool: "add_to_cart", at: t0 };
const cancelled: ActivityEvent = { kind: "cancelled", tool: "checkout", at: t0 };

describe("activityToast", () => {
  it("shows nothing without an event", () => {
    expect(activityToast(null, [], t0)).toBeNull();
  });

  it("shows an activated tool for at least the minimum time", () => {
    expect(MIN_ACTIVE_MS).toBe(1500);
    expect(activityToast(active, [], t0 + 1499)).toEqual({ kind: "active", tool: "add_to_cart" });
    expect(activityToast(active, [], t0 + 1500)).toBeNull();
  });

  it("keeps showing it while a call of that tool is pending", () => {
    expect(activityToast(active, ["add_to_cart"], t0 + 5000)).toEqual({ kind: "active", tool: "add_to_cart" });
  });

  it("is not kept on by a pending call of another tool", () => {
    expect(activityToast(active, ["checkout"], t0 + 5000)).toBeNull();
  });

  it("shows a cancellation for a fixed time, pending calls or not", () => {
    expect(CANCELLED_MS).toBe(2000);
    expect(activityToast(cancelled, ["checkout"], t0 + 1999)).toEqual({ kind: "cancelled", tool: "checkout" });
    expect(activityToast(cancelled, ["checkout"], t0 + 2000)).toBeNull();
  });
});

describe("msUntilChange", () => {
  it("counts down the minimum time of an activated tool", () => {
    expect(msUntilChange(active, [], t0 + 500)).toBe(1000);
  });

  it("waits for the pending call once the minimum time is over", () => {
    expect(msUntilChange(active, ["add_to_cart"], t0 + 2000)).toBeNull();
  });

  it("counts down a cancellation", () => {
    expect(msUntilChange(cancelled, [], t0)).toBe(2000);
  });

  it("has nothing to wait for when nothing is shown", () => {
    expect(msUntilChange(null, [], t0)).toBeNull();
    expect(msUntilChange(active, [], t0 + 1500)).toBeNull();
  });
});
