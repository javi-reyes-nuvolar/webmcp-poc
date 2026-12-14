"use client";

// ES | EN switch. On mount it applies `?lang=` or the stored choice; the
// server always renders Spanish, so the first client render matches it.

import { useEffect } from "react";
import { LOCALES, STORAGE_KEY, initLocale, setLocale, useLocale } from "@/lib/i18n/locale";
import { useT } from "@/lib/i18n/messages";
import styles from "@/app/page.module.css";

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function LocaleSwitch() {
  const locale = useLocale();
  const t = useT();

  useEffect(() => {
    initLocale(window.location.search, readStored());
  }, []);

  useEffect(() => {
    document.title = t("meta.title");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t("meta.description"));
  }, [t]);

  return (
    <div role="group" aria-label={t("locale.switch")} className={styles.localeSwitch}>
      {LOCALES.map((value) => (
        <button
          key={value}
          type="button"
          lang={value}
          aria-pressed={locale === value}
          className={locale === value ? styles.localeActive : styles.localeOption}
          onClick={() => setLocale(value)}
        >
          {value.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
