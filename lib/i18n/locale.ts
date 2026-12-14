// Active UI language. A module store like lib/agentLog.ts: the shop data
// (lib/shop.ts) and the components read it, so a switch is instant and keeps
// the cart. The server always renders Spanish; the client applies `?lang=` or
// the stored choice after hydration (see components/LocaleSwitch.tsx).

import { useSyncExternalStore } from "react";

export type Locale = "es" | "en";
export const LOCALES: readonly Locale[] = ["es", "en"];
export const STORAGE_KEY = "tostador.lang";

let current: Locale = "es";
const listeners = new Set<() => void>();

export function parseLocale(value: unknown): Locale | null {
  if (typeof value !== "string") return null;
  const lower = value.trim().toLowerCase();
  return (LOCALES as readonly string[]).includes(lower) ? (lower as Locale) : null;
}

export const getLocale = (): Locale => current;
export const getServerLocale = (): Locale => "es";

export function setLocale(locale: Locale) {
  if (locale === current) return;
  current = locale;
  if (typeof document !== "undefined") document.documentElement.lang = locale;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, locale);
  } catch {
    // Storage can be blocked; the switch still works for this tab.
  }
  listeners.forEach((listener) => listener());
}

/** Picks the language from `?lang=`, then the stored choice, then Spanish. */
export function initLocale(search: string, stored: string | null) {
  const fromUrl = parseLocale(new URLSearchParams(search).get("lang"));
  setLocale(fromUrl ?? parseLocale(stored) ?? "es");
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, getLocale, getServerLocale);
}
