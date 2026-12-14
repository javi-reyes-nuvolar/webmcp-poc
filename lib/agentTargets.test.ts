import { describe, expect, it } from "vitest";
import { diffTools, highlightTargets } from "./agentTargets";

describe("highlightTargets", () => {
  it.each([
    ["add_to_cart", '{"sku":" gr-100 "}', ["cart", "product:GR-100"]],
    ["remove_from_cart", '{"sku":"CF-100"}', ["cart", "product:CF-100"]],
    ["apply_coupon", '{"code":"CAFE10"}', ["cart"]],
    ["clear_cart", "{}", ["cart"]],
    ["get_product", '{"sku":"br-100"}', ["product:BR-100"]],
    ["get_reviews", '{"sku":"BR-100"}', ["product:BR-100"]],
    ["search_products", "{}", ["catalog"]],
    ["list_orders", "{}", ["orders"]],
    ["get_order_status", '{"orderId":"demo-0001"}', ["order:DEMO-0001"]],
    ["open_page", '{"page":"orders"}', ["nav:/pedidos"]],
    ["open_page", '{"page":"shop"}', ["nav:/"]],
    ["open_page", '{"page":"cart"}', ["nav:/carrito"]],
    ["subscribe_newsletter", '{"email":"a@b.c"}', ["newsletter"]],
  ])("%s %s", (tool, input, expected) => {
    expect(highlightTargets(tool, input)).toEqual(expected);
  });

  it("survives malformed input and unknown tools", () => {
    expect(highlightTargets("add_to_cart", "{")).toEqual(["cart"]);
    expect(highlightTargets("get_product", "null")).toEqual([]);
    expect(highlightTargets("open_page", '{"page":"nope"}')).toEqual([]);
    expect(highlightTargets("dance", "{}")).toEqual([]);
  });
});

describe("diffTools", () => {
  it("lists added and removed names, sorted", () => {
    expect(diffTools(["b", "a", "list_orders"], ["checkout", "a", "b", "apply_coupon"])).toEqual({
      added: ["apply_coupon", "checkout"],
      removed: ["list_orders"],
    });
  });
});
