// Pages an agent can open with the `open_page` tool. Navigating inside the app
// keeps the in-memory state (cart, orders); a full page load would reset it.
// Relative import on purpose: Vitest does not resolve the `@/` alias.
import { ShopError } from "../lib/errors";

export const PAGES = { shop: "/", orders: "/pedidos" } as const;
export type PageName = keyof typeof PAGES;

export function requirePage(input: unknown): (typeof PAGES)[PageName] {
  const name = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (!Object.hasOwn(PAGES, name)) {
    throw new ShopError(`\`page\` must be one of: ${Object.keys(PAGES).join(", ")}.`);
  }
  return PAGES[name as PageName];
}
