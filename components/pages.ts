// Pages an agent can open with the `open_page` tool. Navigating inside the app
// keeps the in-memory state (cart, orders); a full page load would reset it.
// Relative import on purpose: Vitest does not resolve the `@/` alias.
import { ShopError } from "../lib/errors";

export const PAGES = { shop: "/", orders: "/pedidos", cart: "/carrito" } as const;
export type PageName = keyof typeof PAGES;

export function requirePage(input: unknown): (typeof PAGES)[PageName] {
  const name = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (!Object.hasOwn(PAGES, name)) {
    throw new ShopError(`\`page\` must be one of: ${Object.keys(PAGES).join(", ")}.`);
  }
  return PAGES[name as PageName];
}

/**
 * Waits until the app reports arriving at `path` through `waiters`, then
 * resolves one task later so `registerTool` calls made by the new page settle.
 * Rejects with a `ShopError` (an `isError` result) after `timeoutMs`.
 */
export function waitForPath(waiters: Set<(path: string) => void>, path: string, timeoutMs: number): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      waiters.delete(waiter);
    };
    const waiter = (arrived: string) => {
      if (arrived !== path) return;
      stop();
      setTimeout(() => resolve(`Opened ${path}. The tool list changed: list the tools again.`), 0);
    };
    const timer = setTimeout(() => {
      stop();
      reject(new ShopError(`Navigation to ${path} did not finish in ${timeoutMs / 1000} s. Call open_page again.`));
    }, timeoutMs);
    waiters.add(waiter);
  });
}
