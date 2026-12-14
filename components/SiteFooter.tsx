"use client";

import { useT } from "@/lib/i18n/messages";
import styles from "@/app/page.module.css";

export function SiteFooter() {
  const t = useT();
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <span className={styles.brandSmall}>Tostador</span>
        <span>{t("footer.note")}</span>
      </div>
    </footer>
  );
}
