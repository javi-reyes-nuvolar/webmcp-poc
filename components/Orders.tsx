"use client";

import { useSyncExternalStore } from "react";
import { getServerState, getState, orderStatus, subscribe, type OrderStatus } from "@/lib/shop";
import { OrderTools } from "./OrderTools";
import styles from "@/app/page.module.css";

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const dateTime = new Intl.DateTimeFormat("es-ES", { dateStyle: "short", timeStyle: "medium" });
const STATUS_LABEL: Record<OrderStatus, string> = {
  confirmed: "confirmado",
  preparing: "en preparación",
  shipped: "enviado",
};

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
    <main className={styles.columns}>
      <OrderTools />
      <section className={styles.panel} aria-labelledby="orders-title">
        <h2 id="orders-title">Mis pedidos</h2>
        {orders.length === 0 ? (
          <p className={styles.muted}>Todavía no hay pedidos.</p>
        ) : (
          <ul className={styles.orders} data-testid="orders">
            {orders.map((order) => (
              <li key={order.orderId}>
                <div className={styles.orderHead}>
                  <strong>{order.orderId}</strong>
                  <span className={styles.tag}>{STATUS_LABEL[orderStatus(order.createdAt, now)]}</span>
                </div>
                <span className={styles.muted}>{dateTime.format(order.createdAt)}</span>
                <ul>
                  {order.lines.map((line) => (
                    <li key={line.sku}>
                      {line.qty} × {line.name} · {eur.format(line.lineTotal)}
                    </li>
                  ))}
                </ul>
                {order.coupon && (
                  <span className={styles.muted}>
                    Cupón {order.coupon}: −{eur.format(order.discount)}
                  </span>
                )}
                <strong>Total {eur.format(order.total)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
