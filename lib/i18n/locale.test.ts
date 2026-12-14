import { beforeEach, describe, expect, it, vi } from "vitest";

let locale: typeof import("./locale");

beforeEach(async () => {
  vi.resetModules();
  locale = await import("./locale");
});

describe("parseLocale", () => {
  it("accepts es and en in any case and rejects the rest", () => {
    expect(locale.parseLocale("en")).toBe("en");
    expect(locale.parseLocale("EN")).toBe("en");
    expect(locale.parseLocale("es")).toBe("es");
    expect(locale.parseLocale("fr")).toBeNull();
    expect(locale.parseLocale(undefined)).toBeNull();
    expect(locale.parseLocale(3)).toBeNull();
  });
});

describe("initLocale", () => {
  it("prefers ?lang= over the stored value", () => {
    locale.initLocale("?lang=en", "es");
    expect(locale.getLocale()).toBe("en");
  });

  it("uses the stored value when the URL has none", () => {
    locale.initLocale("", "en");
    expect(locale.getLocale()).toBe("en");
  });

  it("falls back to es for unknown values", () => {
    locale.setLocale("en");
    locale.initLocale("?lang=fr", "garbage");
    expect(locale.getLocale()).toBe("es");
  });
});

describe("locale store", () => {
  it("defaults to es and notifies only on a real change", () => {
    expect(locale.getLocale()).toBe("es");
    expect(locale.getServerLocale()).toBe("es");
    const listener = vi.fn();
    const unsubscribe = locale.subscribe(listener);
    locale.setLocale("es");
    expect(listener).not.toHaveBeenCalled();
    locale.setLocale("en");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    locale.setLocale("es");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
