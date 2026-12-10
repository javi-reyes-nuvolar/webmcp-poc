// Single application service. The UI buttons, the WebMCP tools and any test
// all go through these functions, so validation and business rules live in
// exactly one place. Inputs are typed `unknown` on purpose: WebMCP does not
// enforce `inputSchema`, so an agent can send anything.

export type Product = {
  sku: string;
  name: string;
  category: "grinder" | "brewer" | "coffee" | "accessory";
  price: number;
  stock: number;
};

export type CartLine = { sku: string; name: string; qty: number; unitPrice: number; lineTotal: number };
export type Cart = { lines: CartLine[]; total: number };
export type Order = { orderId: string; lines: CartLine[]; total: number };
export type ShopState = { cart: Cart; lastOrder: Order | null };

export const PRODUCTS: readonly Product[] = [
  { sku: "GR-100", name: "Molinillo manual Kōno", category: "grinder", price: 89, stock: 5 },
  { sku: "GR-200", name: "Molinillo eléctrico Atlas", category: "grinder", price: 249, stock: 2 },
  { sku: "BR-100", name: "Cafetera de filtro V60", category: "brewer", price: 28, stock: 12 },
  { sku: "BR-200", name: "Prensa francesa 1 L", category: "brewer", price: 39, stock: 7 },
  { sku: "CF-100", name: "Café Etiopía Guji 250 g", category: "coffee", price: 14.5, stock: 20 },
  { sku: "CF-200", name: "Café Colombia Huila 250 g", category: "coffee", price: 12.9, stock: 0 },
  { sku: "AC-100", name: "Báscula con temporizador", category: "accessory", price: 45, stock: 4 },
  { sku: "AC-200", name: "Filtros de papel (100 uds)", category: "accessory", price: 7.5, stock: 30 },
];

const CATEGORIES = ["grinder", "brewer", "coffee", "accessory"] as const;

export class ShopError extends Error {}

const EMPTY_CART: Cart = { lines: [], total: 0 };
const INITIAL_STATE: ShopState = { cart: EMPTY_CART, lastOrder: null };

let quantities = new Map<string, number>();
let state: ShopState = INITIAL_STATE;
let orderCounter = 0;
const listeners = new Set<() => void>();

const round = (n: number) => Math.round(n * 100) / 100;

function buildCart(): Cart {
  const lines: CartLine[] = [];
  for (const [sku, qty] of quantities) {
    const product = PRODUCTS.find((p) => p.sku === sku)!;
    lines.push({ sku, name: product.name, qty, unitPrice: product.price, lineTotal: round(product.price * qty) });
  }
  return { lines, total: round(lines.reduce((sum, l) => sum + l.lineTotal, 0)) };
}

function commit(lastOrder: Order | null = state.lastOrder) {
  state = { cart: quantities.size ? buildCart() : EMPTY_CART, lastOrder };
  listeners.forEach((listener) => listener());
}

function requireSku(value: unknown): Product {
  if (typeof value !== "string" || !value.trim()) throw new ShopError("`sku` must be a non-empty string.");
  const product = PRODUCTS.find((p) => p.sku === value.trim().toUpperCase());
  if (!product) throw new ShopError(`Unknown SKU "${value}". Call search_products to list valid SKUs.`);
  return product;
}

function requireQty(value: unknown): number {
  const qty = value === undefined ? 1 : value;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > 99) {
    throw new ShopError("`qty` must be an integer between 1 and 99.");
  }
  return qty;
}

// --- store wiring for useSyncExternalStore ---------------------------------

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const getState = () => state;
export const getServerState = () => INITIAL_STATE;

// --- actions ---------------------------------------------------------------

export function searchProducts(input: { query?: unknown; category?: unknown; maxPrice?: unknown } = {}): Product[] {
  const { query, category, maxPrice } = input;
  if (query !== undefined && typeof query !== "string") throw new ShopError("`query` must be a string.");
  if (category !== undefined && !CATEGORIES.includes(category as Product["category"])) {
    throw new ShopError(`\`category\` must be one of: ${CATEGORIES.join(", ")}.`);
  }
  if (maxPrice !== undefined && (typeof maxPrice !== "number" || !Number.isFinite(maxPrice) || maxPrice < 0)) {
    throw new ShopError("`maxPrice` must be a non-negative number.");
  }
  const needle = query?.trim().toLowerCase();
  return PRODUCTS.filter(
    (p) =>
      (!needle || p.name.toLowerCase().includes(needle) || p.sku.toLowerCase().includes(needle)) &&
      (!category || p.category === category) &&
      (maxPrice === undefined || p.price <= maxPrice),
  );
}

export function addToCart(skuInput: unknown, qtyInput?: unknown): Cart {
  const product = requireSku(skuInput);
  const qty = requireQty(qtyInput);
  const next = (quantities.get(product.sku) ?? 0) + qty;
  if (next > product.stock) {
    throw new ShopError(
      product.stock === 0
        ? `${product.sku} is out of stock.`
        : `Only ${product.stock} units of ${product.sku} in stock (${quantities.get(product.sku) ?? 0} already in cart).`,
    );
  }
  quantities = new Map(quantities).set(product.sku, next);
  commit();
  return state.cart;
}

export function removeFromCart(skuInput: unknown): Cart {
  const product = requireSku(skuInput);
  if (!quantities.has(product.sku)) throw new ShopError(`${product.sku} is not in the cart.`);
  quantities = new Map(quantities);
  quantities.delete(product.sku);
  commit();
  return state.cart;
}

export function clearCart(): Cart {
  quantities = new Map();
  commit();
  return state.cart;
}

/** Demo checkout: no payment, it just turns the cart into a fake order. */
export function checkout(): Order {
  if (!quantities.size) throw new ShopError("The cart is empty.");
  const { lines, total } = state.cart;
  const order: Order = { orderId: `DEMO-${String(++orderCounter).padStart(4, "0")}`, lines, total };
  quantities = new Map();
  commit(order);
  return order;
}
