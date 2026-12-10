"use client";

// WebMCP adapter: each hook registers one tool on `document.modelContext`
// while this component is mounted and unregisters it on unmount.
// Targets: use-webmcp-tool 0.4.0, WebMCP draft of 2026-12-08, Chrome 159+.
// Every `execute` delegates to lib/shop.ts, the same code the buttons call.

import { useWebMCP } from "use-webmcp-tool";
import { addToCart, checkout, clearCart, getState, removeFromCart, searchProducts } from "@/lib/shop";
import styles from "@/app/page.module.css";

type Input = Record<string, unknown>;

export function ShopTools({ cartIsEmpty }: { cartIsEmpty: boolean }) {
  const search = useWebMCP<Input>({
    name: "search_products",
    description:
      "Search the shop catalog. Returns SKU, name, category, price in EUR and stock. Call with no arguments to list everything.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Text to match against product name or SKU" },
        category: { type: "string", enum: ["grinder", "brewer", "coffee", "accessory"] },
        maxPrice: { type: "number", description: "Maximum unit price in EUR" },
      },
    },
    annotations: { readOnlyHint: true },
    execute: (input) => ({ products: searchProducts(input ?? {}) }),
  });

  useWebMCP<Input>({
    name: "get_cart",
    description: "Returns the lines and total (EUR) of the user's current shopping cart.",
    annotations: { readOnlyHint: true },
    execute: () => getState().cart,
  });

  useWebMCP<Input>({
    name: "add_to_cart",
    description: "Adds a product to the shopping cart by SKU. Returns the updated cart.",
    inputSchema: {
      type: "object",
      properties: {
        sku: { type: "string", description: "Product SKU, e.g. BR-100" },
        qty: { type: "integer", minimum: 1, maximum: 99, description: "Units to add. Defaults to 1" },
      },
      required: ["sku"],
    },
    execute: (input) => addToCart(input?.sku, input?.qty),
  });

  // State-dependent tools: an agent only sees these while the cart has items.
  useWebMCP<Input>({
    name: "remove_from_cart",
    description: "Removes every unit of one product from the shopping cart. Returns the updated cart.",
    inputSchema: {
      type: "object",
      properties: { sku: { type: "string", description: "SKU of a product currently in the cart" } },
      required: ["sku"],
    },
    enabled: !cartIsEmpty,
    execute: (input) => removeFromCart(input?.sku),
  });

  useWebMCP<Input>({
    name: "clear_cart",
    description: "Empties the shopping cart.",
    enabled: !cartIsEmpty,
    execute: () => clearCart(),
  });

  useWebMCP<Input>({
    name: "checkout",
    description:
      "Places the order for the current cart (demo: no payment is taken). Show the user the cart lines and total and get their confirmation before calling.",
    annotations: { consequentialHint: true },
    enabled: !cartIsEmpty,
    execute: () => checkout(),
  });

  if (search.error) return <p className={styles.badgeError}>WebMCP: {search.error.message}</p>;
  if (!search.supported) return <p className={styles.badgeOff}>WebMCP no disponible en este navegador</p>;
  return <p className={styles.badgeOn}>{search.registered ? "WebMCP activo" : "Registrando herramientas…"}</p>;
}
