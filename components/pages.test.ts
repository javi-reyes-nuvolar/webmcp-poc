import { describe, expect, it } from "vitest";
import { PAGES, requirePage } from "./pages";
import { ShopError } from "../lib/errors";

describe("requirePage", () => {
  it("maps page names to paths, ignoring case and spaces", () => {
    expect(requirePage("shop")).toBe("/");
    expect(requirePage(" Orders ")).toBe("/pedidos");
  });

  it.each(["checkout", "", 3, undefined])("rejects %j", (input) => {
    expect(() => requirePage(input)).toThrow(new ShopError("`page` must be one of: shop, orders."));
  });

  it("lists every page", () => {
    expect(Object.keys(PAGES)).toEqual(["shop", "orders"]);
  });
});
