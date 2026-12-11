"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ShopError,
  addToCart,
  applyCoupon,
  checkout,
  clearCart,
  declineCheckout,
  getReviews,
  getServerState,
  getState,
  removeCoupon,
  removeFromCart,
  subscribe,
  type Category,
  type Product,
} from "@/lib/shop";
import { NewsletterForm } from "./NewsletterForm";
import { ShopTools } from "./ShopTools";
import styles from "@/app/page.module.css";

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const ROAST_LABEL = { light: "Tueste claro", medium: "Tueste medio", dark: "Tueste oscuro" } as const;
const CATEGORY_LABEL: Record<Category, string> = {
  coffee: "Café",
  brewer: "Cafeteras",
  grinder: "Molinillos",
  accessory: "Accesorios",
};
const FILTERS: readonly ("all" | Category)[] = ["all", "coffee", "brewer", "grinder", "accessory"];

const productImage = (sku: string) => `/products/${sku}.jpg`;

function Stars({ rating }: { rating: number }) {
  return (
    <span className={styles.stars} aria-label={`${rating} de 5 estrellas`}>
      {"★".repeat(Math.round(rating))}
      <span className={styles.starsOff}>{"★".repeat(5 - Math.round(rating))}</span>
    </span>
  );
}

export function Shop() {
  const { products, cart, lastOrder, awaitingConfirmation } = useSyncExternalStore(subscribe, getState, getServerState);
  const [error, setError] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [filter, setFilter] = useState<"all" | Category>("all");
  const [detailSku, setDetailSku] = useState<string | null>(null);

  // UI buttons call the same service functions as the WebMCP tools.
  const act = (action: () => unknown) => () => {
    try {
      action();
      setError(null);
    } catch (e) {
      if (!(e instanceof ShopError)) throw e;
      setError(e.message);
    }
  };

  const visible = filter === "all" ? products : products.filter((p) => p.category === filter);
  const detail = products.find((p) => p.sku === detailSku) ?? null;

  return (
    <main>
      <section className={styles.hero}>
        <Image src="/hero.jpg" alt="" fill priority sizes="100vw" className={styles.heroImage} />
        <div className={styles.heroOverlay} />
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>Tostado en pequeños lotes</p>
          <h1 className={styles.heroTitle}>Café de especialidad, preparado a tu manera</h1>
          <p className={styles.heroLead}>
            Granos frescos de origen único y el equipo justo para sacarles todo el sabor: molinillos, goteros y prensas.
          </p>
          <a href="#catalogo" className={styles.heroCta}>
            Ver catálogo
          </a>
        </div>
      </section>

      <div className={styles.shopLayout}>
        <section id="catalogo" aria-labelledby="catalog-title" className={styles.catalog}>
          <div className={styles.sectionHead}>
            <h2 id="catalog-title" className={styles.sectionTitle}>
              Catálogo
            </h2>
            <div className={styles.filters} role="group" aria-label="Filtrar por categoría">
              {FILTERS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={filter === value ? styles.chipActive : styles.chip}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {value === "all" ? "Todo" : CATEGORY_LABEL[value]}
                </button>
              ))}
            </div>
          </div>

          <ul className={styles.grid}>
            {visible.map((product) => {
              const { averageRating, count } = getReviews(product.sku);
              const soldOut = product.stock === 0;
              return (
                <li key={product.sku} className={styles.card}>
                  <button
                    type="button"
                    className={styles.cardMedia}
                    onClick={() => setDetailSku(product.sku)}
                    aria-label={`Ver detalles de ${product.name}`}
                  >
                    <Image
                      src={productImage(product.sku)}
                      alt=""
                      fill
                      sizes="(max-width: 700px) 100vw, (max-width: 1200px) 50vw, 300px"
                      className={styles.cardImage}
                    />
                    {soldOut && <span className={styles.soldOut}>Agotado</span>}
                  </button>
                  <div className={styles.cardBody}>
                    <span className={styles.cardCategory}>{CATEGORY_LABEL[product.category]}</span>
                    <h3 className={styles.cardTitle}>
                      <button type="button" className={styles.cardTitleButton} onClick={() => setDetailSku(product.sku)}>
                        {product.name}
                      </button>
                    </h3>
                    <div className={styles.cardMeta}>
                      <Stars rating={averageRating} />
                      <span className={styles.muted}>
                        {averageRating.toLocaleString("es-ES")} ({count})
                      </span>
                      {product.roast && <span className={styles.roast}>{ROAST_LABEL[product.roast]}</span>}
                    </div>
                    <div className={styles.cardFoot}>
                      <span className={styles.price}>{eur.format(product.price)}</span>
                      <button
                        type="button"
                        className={styles.addButton}
                        onClick={act(() => addToCart(product.sku, 1))}
                        disabled={soldOut}
                      >
                        {soldOut ? "Agotado" : "Añadir"}
                      </button>
                    </div>
                    <span className={styles.stock}>
                      {soldOut ? "Sin stock" : `${product.stock} en stock`} · {product.sku}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <aside id="carrito" aria-labelledby="cart-title" className={styles.cart}>
          <h2 id="cart-title" className={styles.cartTitle}>
            Tu carrito
          </h2>
          {error && (
            <p role="alert" className={styles.alert}>
              {error}
            </p>
          )}
          {cart.notices.length > 0 && (
            <p role="status" className={styles.notice}>
              {cart.notices.join(" ")}
            </p>
          )}
          {cart.lines.length === 0 ? (
            <p className={styles.cartEmpty}>Tu carrito está vacío.</p>
          ) : (
            <>
              <ul className={styles.cartLines} data-testid="cart-lines">
                {cart.lines.map((line) => (
                  <li key={line.sku} className={styles.cartLine}>
                    <span className={styles.cartThumb}>
                      <Image src={productImage(line.sku)} alt="" fill sizes="56px" className={styles.cardImage} />
                    </span>
                    <div className={styles.cartLineText}>
                      <strong>{line.name}</strong>
                      <span className={styles.muted}>
                        {line.qty} × {eur.format(line.unitPrice)}
                      </span>
                    </div>
                    <div className={styles.cartLineEnd}>
                      <span>{eur.format(line.lineTotal)}</span>
                      <button
                        type="button"
                        className={styles.linkButton}
                        onClick={act(() => removeFromCart(line.sku))}
                        aria-label={`Quitar ${line.name}`}
                      >
                        Quitar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <form
                className={styles.couponForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  act(() => {
                    applyCoupon(couponCode);
                    setCouponCode("");
                  })();
                }}
              >
                <label htmlFor="coupon-code" className={styles.visuallyHidden}>
                  Código de cupón
                </label>
                <input
                  id="coupon-code"
                  value={couponCode}
                  onChange={(event) => setCouponCode(event.target.value)}
                  placeholder="Código de cupón"
                  autoComplete="off"
                />
                <button type="submit" className={styles.secondaryButton}>
                  Aplicar
                </button>
              </form>

              <dl className={styles.totals}>
                {cart.coupon && (
                  <>
                    <div>
                      <dt>Subtotal</dt>
                      <dd>{eur.format(cart.subtotal)}</dd>
                    </div>
                    <div className={styles.discountRow} data-testid="cart-coupon">
                      <dt>
                        {cart.coupon.code}{" "}
                        <button type="button" className={styles.linkButton} onClick={act(removeCoupon)}>
                          Quitar
                        </button>
                      </dt>
                      <dd>−{eur.format(cart.discount)}</dd>
                    </div>
                  </>
                )}
                <div className={styles.totalRow}>
                  <dt>Total</dt>
                  <dd data-testid="cart-total">{eur.format(cart.total)}</dd>
                </div>
              </dl>

              {awaitingConfirmation ? (
                // An agent called the checkout tool: nothing is ordered until
                // the user answers here.
                <div
                  role="alertdialog"
                  aria-labelledby="confirm-title"
                  aria-describedby="confirm-text"
                  className={styles.confirm}
                  data-testid="checkout-confirm"
                >
                  <strong id="confirm-title">🤖 Un agente quiere finalizar este pedido</strong>
                  <p id="confirm-text">
                    Revisa las líneas y el total ({eur.format(cart.total)}). No se crea ningún pedido hasta que confirmes.
                  </p>
                  <div className={styles.actions}>
                    <button type="button" className={styles.secondaryButton} onClick={act(declineCheckout)}>
                      Rechazar
                    </button>
                    <button type="button" className={styles.primaryButton} onClick={act(checkout)} autoFocus>
                      Confirmar pedido
                    </button>
                  </div>
                </div>
              ) : (
                <div className={styles.actions}>
                  <button type="button" className={styles.secondaryButton} onClick={act(clearCart)}>
                    Vaciar
                  </button>
                  <button type="button" className={styles.primaryButton} onClick={act(checkout)}>
                    Finalizar pedido
                  </button>
                </div>
              )}
              <p className={styles.demoNote}>Demo: no se realiza ningún pago.</p>
            </>
          )}
          {lastOrder && (
            <p className={styles.success} data-testid="last-order">
              Pedido {lastOrder.orderId} creado · {eur.format(lastOrder.total)}
            </p>
          )}
        </aside>
      </div>

      <NewsletterForm />
      <ProductDialog product={detail} onClose={() => setDetailSku(null)} onAdd={act(() => detail && addToCart(detail.sku, 1))} />
      <ShopTools cartIsEmpty={cart.lines.length === 0} hasCoupon={cart.coupon !== null} />
    </main>
  );
}

// Product details and reviews in a native modal <dialog>: it brings focus
// trapping, Escape to close and the backdrop for free.
function ProductDialog({ product, onClose, onAdd }: { product: Product | null; onClose: () => void; onAdd: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (product && !dialog.open) dialog.showModal();
    if (!product && dialog.open) dialog.close();
  }, [product]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby="product-dialog-title"
    >
      {product && <ProductDetail product={product} onClose={onClose} onAdd={onAdd} />}
    </dialog>
  );
}

function ProductDetail({ product, onClose, onAdd }: { product: Product; onClose: () => void; onAdd: () => void }) {
  // Reviews are static data, so reading them during render is safe. React
  // escapes the text, which is written by customers.
  const { averageRating, count, reviews } = getReviews(product.sku);
  return (
    <div className={styles.dialogInner}>
      <button type="button" className={styles.dialogClose} onClick={onClose} aria-label="Cerrar">
        ✕
      </button>
      <div className={styles.dialogMedia}>
        <Image src={productImage(product.sku)} alt={product.name} fill sizes="(max-width: 800px) 100vw, 420px" className={styles.cardImage} />
      </div>
      <div className={styles.dialogBody}>
        <span className={styles.cardCategory}>{CATEGORY_LABEL[product.category]}</span>
        <h2 id="product-dialog-title" className={styles.dialogTitle}>
          {product.name}
        </h2>
        <div className={styles.cardMeta}>
          <Stars rating={averageRating} />
          <span className={styles.muted}>
            {averageRating.toLocaleString("es-ES")} · {count} reseñas
          </span>
        </div>
        <p className={styles.dialogPrice}>{eur.format(product.price)}</p>
        <p>{product.description}</p>
        <dl className={styles.specs}>
          {product.origin && (
            <div>
              <dt>Origen</dt>
              <dd>{product.origin}</dd>
            </div>
          )}
          {product.roast && (
            <div>
              <dt>Tueste</dt>
              <dd>{ROAST_LABEL[product.roast]}</dd>
            </div>
          )}
          {product.tastingNotes && (
            <div>
              <dt>Notas de cata</dt>
              <dd>{product.tastingNotes.join(", ")}</dd>
            </div>
          )}
          {product.brewMethods && (
            <div>
              <dt>Métodos</dt>
              <dd>{product.brewMethods.join(", ")}</dd>
            </div>
          )}
          {product.specs && (
            <div>
              <dt>Características</dt>
              <dd>{product.specs}</dd>
            </div>
          )}
        </dl>
        <button type="button" className={styles.primaryButton} onClick={onAdd} disabled={product.stock === 0}>
          {product.stock === 0 ? "Agotado" : "Añadir al carrito"}
        </button>

        <h3 className={styles.reviewsTitle}>Reseñas</h3>
        <ul className={styles.reviews}>
          {reviews.map((review) => (
            <li key={review.id}>
              <div className={styles.reviewHead}>
                <Stars rating={review.rating} />
                <strong>{review.author}</strong>
                <span className={styles.muted}>{review.date}</span>
              </div>
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
