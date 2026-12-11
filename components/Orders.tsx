"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { getServerState, getState, orderStatus, subscribe, type OrderStatus } from "@/lib/shop";
import { OrderTools } from "./OrderTools";
import styles from "@/app/page.module.css";

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const dateTime = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" });
const STEPS: readonly { status: OrderStatus; label: string }[] = [
  { status: "confirmed", label: "Confirmado" },
  { status: "preparing", label: "En preparación" },
  { status: "shipped", label: "Enviado" },
];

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

  return (
    <main className={styles.ordersPage}>
      <OrderTools />
      <h1 className={styles.pageTitle}>Mis pedidos</h1>
      {orders.length === 0 ? (
        <div className={styles.emptyState}>
          <p>Todavía no hay pedidos.</p>
          <Link href="/" className={styles.primaryButton}>
            Ir a la tienda
          </Link>
        </div>
      ) : (
        <ul className={styles.orders} data-testid="orders">
          {orders.map((order) => {
            const status = orderStatus(order.createdAt, now);
            const reached = STEPS.findIndex((step) => step.status === status);
            return (
              <li key={order.orderId} className={styles.orderCard}>
                <div className={styles.orderHead}>
                  <div>
                    <strong className={styles.orderId}>{order.orderId}</strong>
                    <span className={styles.muted}>{dateTime.format(order.createdAt)}</span>
                  </div>
                  <strong className={styles.orderTotal}>{eur.format(order.total)}</strong>
                </div>
                <ol className={styles.steps} aria-label={`Estado: ${STEPS[reached].label}`}>
                  {STEPS.map((step, index) => (
                    <li key={step.status} className={index <= reached ? styles.stepDone : styles.step}>
                      {step.label}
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
                      <span className={styles.muted}>{eur.format(line.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                {order.coupon && (
                  <p className={styles.muted}>
                    Cupón {order.coupon}: −{eur.format(order.discount)}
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
