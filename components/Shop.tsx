"use client";

import { useState, useSyncExternalStore } from "react";
import {
  ShopError,
  addToCart,
  applyCoupon,
  checkout,
  clearCart,
  declineCheckout,
  getServerState,
  getState,
  removeCoupon,
  removeFromCart,
  subscribe,
} from "@/lib/shop";
import { getReviews, type Product } from "@/lib/shop";
import { NewsletterForm } from "./NewsletterForm";
import { ShopTools } from "./ShopTools";
import styles from "@/app/page.module.css";

const ROAST_LABEL = { light: "claro", medium: "medio", dark: "oscuro" } as const;

function ProductDetails({ product }: { product: Product }) {
  return (
    <details className={styles.details}>
      <summary>Detalles</summary>
      <p>{product.description}</p>
      {product.origin && <p>Origen: {product.origin}</p>}
      {product.roast && <p>Tueste: {ROAST_LABEL[product.roast]}</p>}
      {product.tastingNotes && <p>Notas de cata: {product.tastingNotes.join(", ")}</p>}
      {product.brewMethods && <p>Métodos: {product.brewMethods.join(", ")}</p>}
      {product.specs && <p>{product.specs}</p>}
      <Reviews sku={product.sku} />
    </details>
  );
}

// Reviews are static data, so reading them during render is safe. React
// escapes the text, which is written by customers.
function Reviews({ sku }: { sku: string }) {
  const { averageRating, count, reviews } = getReviews(sku);
  return (
    <div className={styles.reviews}>
      <strong>
        Reseñas · {averageRating} ★ ({count})
      </strong>
      <ul>
        {reviews.map((review) => (
          <li key={review.id}>
            <span aria-label={`${review.rating} de 5 estrellas`}>{"★".repeat(review.rating)}</span>{" "}
            <span className={styles.muted}>
              {review.author} · {review.date}
            </span>
            <p>{review.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

export function Shop() {
  const { products, cart, lastOrder, awaitingConfirmation } = useSyncExternalStore(subscribe, getState, getServerState);
  const [error, setError] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");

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

  return (
    <main className={styles.columns}>
      <section className={styles.panel} aria-labelledby="catalog-title">
        <h2 id="catalog-title">Catálogo</h2>
        <ul className={styles.products}>
          {products.map((product) => (
            <li key={product.sku}>
              <div>
                <strong>{product.name}</strong>
                <span className={styles.muted}>
                  {product.sku} · {product.stock > 0 ? `${product.stock} en stock` : "agotado"}
                </span>
              </div>
              <span>{eur.format(product.price)}</span>
              <button type="button" onClick={act(() => addToCart(product.sku, 1))} disabled={product.stock === 0}>
                Añadir
              </button>
              <ProductDetails product={product} />
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.panel} aria-labelledby="cart-title">
        <h2 id="cart-title">Carrito</h2>
        {error && (
          <p role="alert" className={styles.badgeError}>
            {error}
          </p>
        )}
        {cart.notices.length > 0 && (
          <p role="status" className={styles.notice}>
            {cart.notices.join(" ")}
          </p>
        )}
        {cart.lines.length === 0 ? (
          <p className={styles.muted}>Vacío.</p>
        ) : (
          <>
            <ul className={styles.products} data-testid="cart-lines">
              {cart.lines.map((line) => (
                <li key={line.sku}>
                  <div>
                    <strong>{line.name}</strong>
                    <span className={styles.muted}>
                      {line.qty} × {eur.format(line.unitPrice)}
                    </span>
                  </div>
                  <span>{eur.format(line.lineTotal)}</span>
                  <button type="button" onClick={act(() => removeFromCart(line.sku))}>
                    Quitar
                  </button>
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
              <label htmlFor="coupon-code">Cupón</label>
              <input
                id="coupon-code"
                value={couponCode}
                onChange={(event) => setCouponCode(event.target.value)}
                autoComplete="off"
              />
              <button type="submit">Aplicar</button>
            </form>
            {cart.coupon && (
              <>
                <p className={styles.total}>
                  Subtotal <span>{eur.format(cart.subtotal)}</span>
                </p>
                <p className={styles.total} data-testid="cart-coupon">
                  <span>
                    Cupón <strong>{cart.coupon.code}</strong> · {cart.coupon.description}{" "}
                    <button type="button" onClick={act(removeCoupon)}>
                      Quitar
                    </button>
                  </span>
                  <span>−{eur.format(cart.discount)}</span>
                </p>
              </>
            )}
            <p className={styles.total}>
              Total <strong data-testid="cart-total">{eur.format(cart.total)}</strong>
            </p>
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
                <strong id="confirm-title">Un agente quiere finalizar este pedido</strong>
                <p id="confirm-text">
                  Revisa las líneas y el total ({eur.format(cart.total)}). No se crea ningún pedido hasta que confirmes.
                </p>
                <div className={styles.actions}>
                  <button type="button" onClick={act(declineCheckout)}>
                    Rechazar
                  </button>
                  <button type="button" className={styles.primary} onClick={act(checkout)} autoFocus>
                    Confirmar pedido
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.actions}>
                <button type="button" onClick={act(clearCart)}>
                  Vaciar
                </button>
                <button type="button" className={styles.primary} onClick={act(checkout)}>
                  Finalizar pedido (demo)
                </button>
              </div>
            )}
          </>
        )}
        {lastOrder && (
          <p className={styles.badgeOn} data-testid="last-order">
            Pedido {lastOrder.orderId} creado · {eur.format(lastOrder.total)} (sin pago real)
          </p>
        )}
      </section>

      <NewsletterForm />
      <ShopTools cartIsEmpty={cart.lines.length === 0} hasCoupon={cart.coupon !== null} />
    </main>
  );
}
