// Which part of the page a tool call touched, for the highlight that shows
// the audience what the agent just did. Keys match `data-agent` attributes.
// Relative import on purpose: Vitest does not resolve the `@/` alias.
import { PAGES } from "../components/pages";

function parse(inputJson: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(inputJson);
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const id = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim().toUpperCase() : null);

export function highlightTargets(tool: string, inputJson: string): string[] {
  const input = parse(inputJson);
  const sku = id(input.sku);
  switch (tool) {
    case "add_to_cart":
    case "remove_from_cart":
      return sku ? ["cart", `product:${sku}`] : ["cart"];
    case "apply_coupon":
    case "remove_coupon":
    case "clear_cart":
    case "get_cart":
    case "checkout":
      return ["cart"];
    case "get_product":
    case "get_reviews":
      return sku ? [`product:${sku}`] : [];
    case "search_products":
      return ["catalog"];
    case "list_orders":
      return ["orders"];
    case "get_order_status": {
      const orderId = id(input.orderId);
      return orderId ? [`order:${orderId}`] : ["orders"];
    }
    case "open_page": {
      const page = typeof input.page === "string" ? input.page.trim().toLowerCase() : "";
      // The cart has no nav link: the header cart pill stands for it.
      if (page === "cart") return ["cart"];
      return Object.hasOwn(PAGES, page) ? [`nav:${PAGES[page as keyof typeof PAGES]}`] : [];
    }
    case "subscribe_newsletter":
      return ["newsletter"];
    default:
      return [];
  }
}

export function diffTools(prev: string[], next: string[]): { added: string[]; removed: string[] } {
  const before = new Set(prev);
  const after = new Set(next);
  return {
    added: next.filter((name) => !before.has(name)).sort(),
    removed: prev.filter((name) => !after.has(name)).sort(),
  };
}
