"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ShopError,
  addToCart,
  getReviews,
  getServerState,
  getState,
  subscribe,
  type Category,
  type Product,
} from "@/lib/shop";
import { formatDay, formatPrice, formatRating } from "@/lib/i18n/format";
import { useLocale } from "@/lib/i18n/locale";
import { usePlural, useT } from "@/lib/i18n/messages";
import { NewsletterForm } from "./NewsletterForm";
import styles from "@/app/page.module.css";

const roastKey = (roast: NonNullable<Product["roast"]>) => `roast.${roast}` as const;
const categoryKey = (category: "all" | Category) => `category.${category}` as const;
const FILTERS: readonly ("all" | Category)[] = ["all", "coffee", "brewer", "grinder", "accessory"];

const productImage = (sku: string) => `/products/${sku}.jpg`;

function Stars({ rating }: { rating: number }) {
  const t = useT();
  const locale = useLocale();
  return (
    <span className={styles.stars} aria-label={t("shop.stars", { rating: formatRating(locale, rating) })}>
      {"★".repeat(Math.round(rating))}
      <span className={styles.starsOff}>{"★".repeat(5 - Math.round(rating))}</span>
    </span>
  );
}

export function Shop() {
  const { products } = useSyncExternalStore(subscribe, getState, getServerState);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | Category>("all");
  const [detailSku, setDetailSku] = useState<string | null>(null);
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

  const visible = filter === "all" ? products : products.filter((p) => p.category === filter);
  const detail = products.find((p) => p.sku === detailSku) ?? null;

  return (
    <main>
      <section className={styles.hero}>
        <Image src="/hero.jpg" alt="" fill priority sizes="100vw" className={styles.heroImage} />
        <div className={styles.heroOverlay} />
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>{t("hero.eyebrow")}</p>
          <h1 className={styles.heroTitle}>{t("hero.title")}</h1>
          <p className={styles.heroLead}>{t("hero.lead")}</p>
          <a href="#catalogo" className={styles.heroCta}>
            {t("hero.cta")}
          </a>
        </div>
      </section>

      <div className={styles.shopLayout}>
        <section id="catalogo" aria-labelledby="catalog-title" className={styles.catalog} data-agent="catalog">
          <div className={styles.sectionHead}>
            <h2 id="catalog-title" className={styles.sectionTitle}>
              {t("shop.catalog")}
            </h2>
            <div className={styles.filters} role="group" aria-label={t("shop.filter")}>
              {FILTERS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={filter === value ? styles.chipActive : styles.chip}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {t(categoryKey(value))}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className={`${styles.alert} ${styles.catalogAlert}`}>
              {error}
            </p>
          )}

          <ul className={styles.grid}>
            {visible.map((product) => {
              const { averageRating, count } = getReviews(product.sku);
              const soldOut = product.stock === 0;
              return (
                <li key={product.sku} className={styles.card} data-agent={`product:${product.sku}`}>
                  <button
                    type="button"
                    className={styles.cardMedia}
                    onClick={() => setDetailSku(product.sku)}
                    aria-label={t("shop.details", { name: product.name })}
                  >
                    <Image
                      src={productImage(product.sku)}
                      alt=""
                      fill
                      sizes="(max-width: 700px) 100vw, (max-width: 1200px) 50vw, 300px"
                      className={styles.cardImage}
                    />
                    {soldOut && <span className={styles.soldOut}>{t("shop.soldOut")}</span>}
                  </button>
                  <div className={styles.cardBody}>
                    <span className={styles.cardCategory}>{t(categoryKey(product.category))}</span>
                    <h3 className={styles.cardTitle}>
                      <button type="button" className={styles.cardTitleButton} onClick={() => setDetailSku(product.sku)}>
                        {product.name}
                      </button>
                    </h3>
                    <div className={styles.cardMeta}>
                      <Stars rating={averageRating} />
                      <span className={styles.muted}>
                        {formatRating(locale, averageRating)} ({count})
                      </span>
                      {product.roast && <span className={styles.roast}>{t(roastKey(product.roast))}</span>}
                    </div>
                    <div className={styles.cardFoot}>
                      <span className={styles.price}>{eur(product.price)}</span>
                      <button
                        type="button"
                        className={styles.addButton}
                        onClick={act(() => addToCart(product.sku, 1))}
                        disabled={soldOut}
                      >
                        {soldOut ? t("shop.soldOut") : t("shop.add")}
                      </button>
                    </div>
                    <span className={styles.stock}>
                      {soldOut ? t("shop.noStock") : t("shop.inStock", { n: product.stock })} · {product.sku}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

      </div>

      <NewsletterForm />
      <ProductDialog product={detail} onClose={() => setDetailSku(null)} onAdd={act(() => detail && addToCart(detail.sku, 1))} />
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
  const locale = useLocale();
  const t = useT();
  const tp = usePlural();
  return (
    <div className={styles.dialogInner}>
      <button type="button" className={styles.dialogClose} onClick={onClose} aria-label={t("product.close")}>
        ✕
      </button>
      <div className={styles.dialogMedia}>
        <Image src={productImage(product.sku)} alt={product.name} fill sizes="(max-width: 800px) 100vw, 420px" className={styles.cardImage} />
      </div>
      <div className={styles.dialogBody}>
        <span className={styles.cardCategory}>{t(categoryKey(product.category))}</span>
        <h2 id="product-dialog-title" className={styles.dialogTitle}>
          {product.name}
        </h2>
        <div className={styles.cardMeta}>
          <Stars rating={averageRating} />
          <span className={styles.muted}>
            {tp("product.reviewCount", count, { rating: formatRating(locale, averageRating) })}
          </span>
        </div>
        <p className={styles.dialogPrice}>{formatPrice(locale, product.price)}</p>
        <p>{product.description}</p>
        <dl className={styles.specs}>
          {product.origin && (
            <div>
              <dt>{t("product.origin")}</dt>
              <dd>{product.origin}</dd>
            </div>
          )}
          {product.roast && (
            <div>
              <dt>{t("product.roast")}</dt>
              <dd>{t(roastKey(product.roast))}</dd>
            </div>
          )}
          {product.tastingNotes && (
            <div>
              <dt>{t("product.notes")}</dt>
              <dd>{product.tastingNotes.join(", ")}</dd>
            </div>
          )}
          {product.brewMethods && (
            <div>
              <dt>{t("product.methods")}</dt>
              <dd>{product.brewMethods.join(", ")}</dd>
            </div>
          )}
          {product.specs && (
            <div>
              <dt>{t("product.specs")}</dt>
              <dd>{product.specs}</dd>
            </div>
          )}
        </dl>
        <button type="button" className={styles.primaryButton} onClick={onAdd} disabled={product.stock === 0}>
          {product.stock === 0 ? t("shop.soldOut") : t("product.addToCart")}
        </button>

        <h3 className={styles.reviewsTitle}>{t("product.reviews")}</h3>
        <ul className={styles.reviews}>
          {reviews.map((review) => (
            <li key={review.id}>
              <div className={styles.reviewHead}>
                <Stars rating={review.rating} />
                <strong>{review.author}</strong>
                <span className={styles.muted}>{formatDay(locale, review.date)}</span>
              </div>
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
