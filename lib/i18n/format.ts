import type { Locale } from "./locale";

const INTL: Record<Locale, "es-ES" | "en-GB"> = { es: "es-ES", en: "en-GB" };
export const intlLocale = (locale: Locale) => INTL[locale];

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
function formatter<T extends Intl.NumberFormat | Intl.DateTimeFormat>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

export const formatPrice = (locale: Locale, amount: number) =>
  formatter(`price-${locale}`, () => new Intl.NumberFormat(INTL[locale], { style: "currency", currency: "EUR" })).format(amount);

export const formatRating = (locale: Locale, rating: number) =>
  formatter(`rating-${locale}`, () => new Intl.NumberFormat(INTL[locale], { maximumFractionDigits: 1 })).format(rating);

export const formatDateTime = (locale: Locale, ms: number) =>
  formatter(`datetime-${locale}`, () => new Intl.DateTimeFormat(INTL[locale], { dateStyle: "medium", timeStyle: "short" })).format(ms);

export const formatTime = (locale: Locale, ms: number) =>
  formatter(`time-${locale}`, () => new Intl.DateTimeFormat(INTL[locale], { timeStyle: "medium" })).format(ms);

/** Review dates are YYYY-MM-DD strings. */
export const formatDay = (locale: Locale, isoDay: string) =>
  formatter(`day-${locale}`, () => new Intl.DateTimeFormat(INTL[locale], { dateStyle: "medium", timeZone: "UTC" })).format(
    new Date(`${isoDay}T00:00:00Z`),
  );
