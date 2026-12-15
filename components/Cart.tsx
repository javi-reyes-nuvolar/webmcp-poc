"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  ShopError,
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
import { formatPrice } from "@/lib/i18n/format";
import { useLocale } from "@/lib/i18n/locale";
import { type MessageKey, useT } from "@/lib/i18n/messages";
import { CartTools } from "./CartTools";
import styles from "@/app/page.module.css";

const couponKey = (code: string) => `coupon.${code}` as MessageKey;
const productImage = (sku: string) => `/products/${sku}.jpg`;

// The cart page (/carrito). It also mounts the cart-dependent WebMCP tools,
// so an agent sees them only here.
export function Cart() {
  const { cart, lastOrder, awaitingConfirmation } = useSyncExternalStore(subscribe, getState, getServerState);
  const [error, setError] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const locale = useLocale();
  const t = useT();
  const eur = (amount: number) => formatPrice(locale, amount);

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
    <main className={styles.cartPage}>
      <h1 id="cart-title" className={styles.pageTitle}>
        {t("cart.title")}
      </h1>
      <section aria-labelledby="cart-title" className={styles.cartPanel} data-agent="cart">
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
          <div className={styles.cartEmptyState}>
            <p className={styles.cartEmpty}>{t("cart.empty")}</p>
            <Link href="/" className={styles.primaryButton}>
              {t("cart.goShop")}
            </Link>
          </div>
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
                      {line.qty} × {eur(line.unitPrice)}
                    </span>
                  </div>
                  <div className={styles.cartLineEnd}>
                    <span>{eur(line.lineTotal)}</span>
                    <button
                      type="button"
                      className={styles.linkButton}
                      onClick={act(() => removeFromCart(line.sku))}
                      aria-label={t("cart.removeLabel", { name: line.name })}
                    >
                      {t("cart.remove")}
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
                {t("cart.couponLabel")}
              </label>
              <input
                id="coupon-code"
                value={couponCode}
                onChange={(event) => setCouponCode(event.target.value)}
                placeholder={t("cart.couponLabel")}
                autoComplete="off"
              />
              <button type="submit" className={styles.secondaryButton}>
                {t("cart.apply")}
              </button>
            </form>

            <dl className={styles.totals}>
              {cart.coupon && (
                <>
                  <div>
                    <dt>{t("cart.subtotal")}</dt>
                    <dd>{eur(cart.subtotal)}</dd>
                  </div>
                  <div className={styles.discountRow} data-testid="cart-coupon">
                    <dt title={t(couponKey(cart.coupon.code))}>
                      {cart.coupon.code}{" "}
                      <button type="button" className={styles.linkButton} onClick={act(removeCoupon)}>
                        {t("cart.remove")}
                      </button>
                    </dt>
                    <dd>−{eur(cart.discount)}</dd>
                  </div>
                </>
              )}
              <div className={styles.totalRow}>
                <dt>{t("cart.total")}</dt>
                <dd data-testid="cart-total">{eur(cart.total)}</dd>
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
                <strong id="confirm-title">{t("cart.agentTitle")}</strong>
                <p id="confirm-text">{t("cart.agentText", { total: eur(cart.total) })}</p>
                <div className={styles.actions}>
                  {/* Focus goes to the safe choice: a stray Enter must not place the agent's order. */}
                  <button type="button" className={styles.secondaryButton} onClick={act(declineCheckout)} autoFocus>
                    {t("cart.decline")}
                  </button>
                  <button type="button" className={styles.primaryButton} onClick={act(checkout)}>
                    {t("cart.confirm")}
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.actions}>
                <button type="button" className={styles.secondaryButton} onClick={act(clearCart)}>
                  {t("cart.clear")}
                </button>
                <button type="button" className={styles.primaryButton} onClick={act(checkout)}>
                  {t("cart.checkout")}
                </button>
              </div>
            )}
            <p className={styles.demoNote}>{t("cart.demoNote")}</p>
          </>
        )}
        {lastOrder && (
          <p className={styles.success} data-testid="last-order">
            {t("cart.placed", { id: lastOrder.orderId, total: eur(lastOrder.total) })}
          </p>
        )}
      </section>
      <CartTools cartIsEmpty={cart.lines.length === 0} hasCoupon={cart.coupon !== null} />
    </main>
  );
}
