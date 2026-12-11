// Catalog data and product types. Stock here is the initial stock: the live
// value is kept by lib/shop.ts and goes down when an order is placed.

export type Category = "grinder" | "brewer" | "coffee" | "accessory";
export type Roast = "light" | "medium" | "dark";

export type Product = {
  sku: string;
  name: string;
  category: Category;
  price: number;
  stock: number;
  description: string;
  /** Coffee only. */
  origin?: string;
  /** Coffee only. */
  roast?: Roast;
  /** Coffee only. */
  tastingNotes?: string[];
  /** Coffee only: brewers that suit it. */
  brewMethods?: string[];
  /** Gear only: one line of technical details. */
  specs?: string;
};

/** What search results carry: enough to choose, without the long details. */
export type ProductSummary = Pick<Product, "sku" | "name" | "category" | "price" | "stock" | "roast">;

export const CATEGORIES: readonly Category[] = ["grinder", "brewer", "coffee", "accessory"];

export const CATALOG: readonly Product[] = [
  {
    sku: "GR-100",
    name: "Molinillo manual Kōno",
    category: "grinder",
    price: 89,
    stock: 5,
    description: "Molinillo manual de muelas cónicas, pensado para filtro y prensa francesa.",
    specs: "Muelas cónicas de acero de 38 mm, 30 g de capacidad, ajuste por pasos.",
  },
  {
    sku: "GR-200",
    name: "Molinillo eléctrico Atlas",
    category: "grinder",
    price: 249,
    stock: 2,
    description: "Molinillo eléctrico de muelas planas con molienda uniforme del espresso al filtro.",
    specs: "Muelas planas de 64 mm, 40 ajustes, motor de 150 W, tolva de 250 g.",
  },
  {
    sku: "BR-100",
    name: "Cafetera de filtro V60",
    category: "brewer",
    price: 28,
    stock: 12,
    description: "Gotero cónico de cerámica para café de filtro limpio y aromático, de 1 a 4 tazas.",
    specs: "Cerámica, tamaño 02, usa filtros de papel cónicos.",
  },
  {
    sku: "BR-200",
    name: "Prensa francesa 1 L",
    category: "brewer",
    price: 39,
    stock: 7,
    description: "Prensa de inmersión que da un café con cuerpo, ideal para tuestes medios y oscuros.",
    specs: "Vidrio de borosilicato y acero inoxidable, 1 litro, filtro de malla doble.",
  },
  {
    sku: "CF-100",
    name: "Café Etiopía Guji 250 g",
    category: "coffee",
    price: 14.5,
    stock: 20,
    description: "Café lavado de altura, brillante y floral, para quien prefiere tazas ligeras y aromáticas.",
    origin: "Guji, Etiopía",
    roast: "light",
    tastingNotes: ["melocotón", "jazmín", "limón"],
    brewMethods: ["V60", "Chemex"],
  },
  {
    sku: "CF-200",
    name: "Café Colombia Huila 250 g",
    category: "coffee",
    price: 12.9,
    stock: 0,
    description: "Café equilibrado y dulce, con buen cuerpo; funciona en casi cualquier método.",
    origin: "Huila, Colombia",
    roast: "medium",
    tastingNotes: ["chocolate", "panela", "frutos secos"],
    brewMethods: ["V60", "prensa francesa", "espresso"],
  },
  {
    sku: "CF-300",
    name: "Café Brasil Cerrado 250 g",
    category: "coffee",
    price: 11.9,
    stock: 15,
    description: "Café natural de tueste oscuro, intenso y con poca acidez, para quien busca un café fuerte.",
    origin: "Cerrado Mineiro, Brasil",
    roast: "dark",
    tastingNotes: ["cacao amargo", "caramelo tostado", "avellana"],
    brewMethods: ["prensa francesa", "espresso", "moka"],
  },
  {
    sku: "AC-100",
    name: "Báscula con temporizador",
    category: "accessory",
    price: 45,
    stock: 4,
    description: "Báscula de precisión con temporizador para repetir cada receta.",
    specs: "Precisión de 0,1 g hasta 2 kg, temporizador automático, recargable por USB-C.",
  },
  {
    sku: "AC-200",
    name: "Filtros de papel (100 uds)",
    category: "accessory",
    price: 7.5,
    stock: 30,
    description: "Filtros cónicos de papel sin blanquear para goteros tamaño 02.",
    specs: "100 unidades, tamaño 02, papel sin blanquear.",
  },
];
