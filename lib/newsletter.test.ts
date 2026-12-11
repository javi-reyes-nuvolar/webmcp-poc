import { beforeEach, describe, expect, it, vi } from "vitest";

let newsletter: typeof import("./newsletter");
let ShopError: typeof import("./errors").ShopError;

beforeEach(async () => {
  vi.resetModules();
  newsletter = await import("./newsletter");
  ({ ShopError } = await import("./errors"));
});

describe("subscribeNewsletter", () => {
  it("trims and lower-cases the email", () => {
    expect(newsletter.subscribeNewsletter("  Ana@Example.COM ", "guias")).toEqual({
      email: "ana@example.com",
      topic: "guias",
      subscribers: 1,
    });
  });

  it.each(["no-at-sign", "", "a@b", 42])("rejects the email %j", (email) => {
    expect(() => newsletter.subscribeNewsletter(email, "ofertas")).toThrow(
      new ShopError("`email` must be a valid email address."),
    );
  });

  it("rejects an unknown topic", () => {
    expect(() => newsletter.subscribeNewsletter("ana@example.com", "deportes")).toThrow(
      new ShopError("`topic` must be one of: novedades, ofertas, guias."),
    );
  });

  it("counts each email once", () => {
    newsletter.subscribeNewsletter("ana@example.com", "ofertas");
    expect(newsletter.subscribeNewsletter("ANA@example.com", "guias").subscribers).toBe(1);
  });
});
