"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { formatPrice } from "@/lib/i18n/format";
import { useLocale } from "@/lib/i18n/locale";
import { usePlural, useT } from "@/lib/i18n/messages";
import { getServerState, getState, subscribe } from "@/lib/shop";
import { LocaleSwitch } from "./LocaleSwitch";
import styles from "@/app/page.module.css";

const LINKS = [
  { href: "/", label: "header.shop" },
  { href: "/pedidos", label: "header.orders" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const { cart, awaitingConfirmation } = useSyncExternalStore(subscribe, getState, getServerState);
  const locale = useLocale();
  const t = useT();
  const tp = usePlural();
  const total = formatPrice(locale, cart.total);
  const units = cart.lines.reduce((sum, line) => sum + line.qty, 0);

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.brand}>
          <span aria-hidden="true" className={styles.brandMark}>
            ☕
          </span>
          Tostador
        </Link>
        <nav aria-label={t("header.sections")} className={styles.nav}>
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={pathname === link.href ? styles.navActive : styles.navLink}
              aria-current={pathname === link.href ? "page" : undefined}
              data-agent={`nav:${link.href}`}
            >
              {t(link.label)}
            </Link>
          ))}
        </nav>
        <LocaleSwitch />
        <Link
          href="/carrito"
          className={styles.cartPill}
          data-agent="cart"
          aria-label={tp("header.cartLabel", units, { total })}
          aria-current={pathname === "/carrito" ? "page" : undefined}
        >
          <span aria-hidden="true">🛒</span>
          <span className={styles.cartCount}>{units}</span>
          <span className={styles.cartPillTotal}>{total}</span>
        </Link>
      </div>
      {/* The cart page shows the prompt itself; elsewhere the agent's checkout
          would wait unseen, so point the user to it. */}
      {awaitingConfirmation && pathname !== "/carrito" && (
        <div role="alert" className={styles.pendingBanner}>
          <span>{t("banner.pending")}</span>
          <Link href="/carrito" className={styles.pendingLink}>
            {t("banner.review")}
          </Link>
        </div>
      )}
    </header>
  );
}
