"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { getServerState, getState, subscribe } from "@/lib/shop";
import styles from "@/app/page.module.css";

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const LINKS = [
  { href: "/", label: "Tienda" },
  { href: "/pedidos", label: "Mis pedidos" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const { cart } = useSyncExternalStore(subscribe, getState, getServerState);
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
        <nav aria-label="Secciones" className={styles.nav}>
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={pathname === link.href ? styles.navActive : styles.navLink}
              aria-current={pathname === link.href ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <Link href="/#carrito" className={styles.cartPill} aria-label={`Carrito: ${units} artículos, ${eur.format(cart.total)}`}>
          <span aria-hidden="true">🛒</span>
          <span className={styles.cartCount}>{units}</span>
          <span className={styles.cartPillTotal}>{eur.format(cart.total)}</span>
        </Link>
      </div>
    </header>
  );
}
