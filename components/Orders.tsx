"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { getServerState, getState, orderStatus, subscribe, type OrderStatus } from "@/lib/shop";
import { formatDateTime, formatPrice } from "@/lib/i18n/format";
import { useLocale } from "@/lib/i18n/locale";
import { useT } from "@/lib/i18n/messages";
import { OrderTools } from "./OrderTools";
import styles from "@/app/page.module.css";

const STEPS: readonly OrderStatus[] = ["confirmed", "preparing", "shipped"];

// The status follows the clock, so the page re-reads it every 5 s. The value
// is rounded to the tick, so repeated reads within a tick are equal, as
// useSyncExternalStore requires. The server snapshot (0) is never shown: on
// the server there are no orders.
const TICK_MS = 5000;
const subscribeClock = (onTick: () => void) => {
  const timer = setInterval(onTick, TICK_MS);
  return () => clearInterval(timer);
};
const readClock = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;

export function Orders() {
  const { orders } = useSyncExternalStore(subscribe, getState, getServerState);
  const now = useSyncExternalStore(subscribeClock, readClock, () => 0);
  const locale = useLocale();
  const t = useT();
  const eur = (amount: number) => formatPrice(locale, amount);

  return (
    <main className={styles.ordersPage}>
      <OrderTools />
      <h1 className={styles.pageTitle}>{t("orders.title")}</h1>
      {orders.length === 0 ? (
        <div className={styles.emptyState}>
          <p>{t("orders.empty")}</p>
          <Link href="/" className={styles.primaryButton}>
            {t("orders.goShop")}
          </Link>
        </div>
      ) : (
        <ul className={styles.orders} data-testid="orders" data-agent="orders">
          {orders.map((order) => {
            const status = orderStatus(order.createdAt, now);
            const reached = STEPS.indexOf(status);
            return (
              <li key={order.orderId} className={styles.orderCard} data-agent={`order:${order.orderId}`}>
                <div className={styles.orderHead}>
                  <div>
                    <strong className={styles.orderId}>{order.orderId}</strong>
                    <span className={styles.muted}>{formatDateTime(locale, order.createdAt)}</span>
                  </div>
                  <strong className={styles.orderTotal}>{eur(order.total)}</strong>
                </div>
                <ol className={styles.steps} aria-label={t("orders.statusLabel", { status: t(`status.${status}`) })}>
                  {STEPS.map((step, index) => (
                    <li key={step} className={index <= reached ? styles.stepDone : styles.step}>
                      {t(`status.${step}`)}
                    </li>
                  ))}
                </ol>
                <ul className={styles.orderLines}>
                  {order.lines.map((line) => (
                    <li key={line.sku}>
                      <span className={styles.cartThumb}>
                        <Image src={`/products/${line.sku}.jpg`} alt="" fill sizes="56px" className={styles.cardImage} />
                      </span>
                      <span>
                        {line.qty} × {line.name}
                      </span>
                      <span className={styles.muted}>{eur(line.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                {order.coupon && (
                  <p className={styles.muted}>
                    {t("orders.coupon", { code: order.coupon, amount: eur(order.discount) })}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
