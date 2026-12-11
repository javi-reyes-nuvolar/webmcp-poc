"use client";

// WebMCP adapter for the tools of the shop page (/) that depend on the cart.
// An agent only sees them while the cart allows them; they disappear when it
// navigates to another page. Every `execute` delegates to lib/shop.ts.

import { useEffect } from "react";
import { useWebMCP } from "use-webmcp-tool";
import { traced } from "./traced";
import { applyCoupon, clearCart, removeCoupon, removeFromCart, requestCheckout } from "@/lib/shop";
import { publishToolSync, setPageToolsMounted, settled, syncKey } from "./toolSync";

type Input = Record<string, unknown>;

export function ShopTools({ cartIsEmpty, hasCoupon }: { cartIsEmpty: boolean; hasCoupon: boolean }) {
  const remove = useWebMCP<Input>({
    name: "remove_from_cart",
    description:
      "Removes units of one product from the shopping cart: `qty` units, or every unit when `qty` is omitted. Returns the updated cart.",
    inputSchema: {
      type: "object",
      properties: {
        sku: { type: "string", description: "SKU of a product currently in the cart" },
        qty: {
          type: "integer",
          minimum: 1,
          maximum: 99,
          description: "Units to remove, at most the units in the cart. Omit to remove every unit",
        },
      },
      required: ["sku"],
    },
    annotations: { readOnlyHint: false, consequentialHint: false },
    enabled: !cartIsEmpty,
    execute: traced("remove_from_cart", (input) => settled(removeFromCart(input?.sku, input?.qty))),
  });

  const clear = useWebMCP<Input>({
    name: "clear_cart",
    description: "Empties the shopping cart.",
    annotations: { readOnlyHint: false, consequentialHint: false },
    enabled: !cartIsEmpty,
    execute: traced("clear_cart", () => settled(clearCart())),
  });

  // The page, not the agent, enforces approval: the call stays pending until
  // the user accepts or declines the prompt that Shop.tsx shows.
  const placeOrder = useWebMCP<Input>({
    name: "checkout",
    description:
      "Asks the user to confirm the order for the current cart (demo: no payment is taken). The page shows the user a confirmation prompt and this call stays pending until they answer: it returns the order if they accept and an error if they decline.",
    annotations: { consequentialHint: true },
    enabled: !cartIsEmpty,
    execute: traced("checkout", async (_input, { signal }) => settled(await requestCheckout(signal))),
  });

  const apply = useWebMCP<Input>({
    name: "apply_coupon",
    description:
      "Applies a discount coupon to the cart, replacing any coupon already applied (one at a time). Returns the updated cart; its `notices` explain any change made on its own, such as a coupon removed later because the cart no longer qualifies.",
    inputSchema: {
      type: "object",
      properties: { code: { type: "string", description: "Coupon code, e.g. BIENVENIDA5. Case does not matter" } },
      required: ["code"],
    },
    annotations: { readOnlyHint: false, consequentialHint: false },
    enabled: !cartIsEmpty,
    execute: traced("apply_coupon", (input) => settled(applyCoupon(input?.code))),
  });

  const unapply = useWebMCP<Input>({
    name: "remove_coupon",
    description: "Removes the coupon applied to the cart. Returns the updated cart.",
    annotations: { readOnlyHint: false, consequentialHint: false },
    enabled: hasCoupon,
    execute: traced("remove_coupon", () => settled(removeCoupon())),
  });

  // Declared before the publishing effect so that, on mount, the page counts
  // as having state-dependent tools before it publishes their state.
  useEffect(() => {
    setPageToolsMounted(true);
    return () => setPageToolsMounted(false);
  }, []);

  const toolsMatchState =
    [remove, clear, placeOrder, apply].every((tool) => tool.registered === !cartIsEmpty) &&
    unapply.registered === hasCoupon;
  // Publish the key of the props these tools were rendered with, not of the
  // store: a tool call may change the store before this effect runs.
  useEffect(() => {
    publishToolSync(toolsMatchState ? syncKey(cartIsEmpty, hasCoupon) : null);
  }, [toolsMatchState, cartIsEmpty, hasCoupon]);

  return null;
}
