// UI copy in both languages. Tool descriptions, errors and notices are not
// here: they stay in English because the agent reads them.

import { useCallback } from "react";
import { type Locale, useLocale } from "./locale";

export const es = {
  "cart.units": "{n} uds.",
} as const;

export type MessageKey = keyof typeof es;

export const en: Record<MessageKey, string> = {
  "cart.units": "{n} items",
};

const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = { es, en };

export function t(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const text = DICTIONARIES[locale][key];
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export function useT() {
  const locale = useLocale();
  return useCallback((key: MessageKey, vars?: Record<string, string | number>) => t(locale, key, vars), [locale]);
}
