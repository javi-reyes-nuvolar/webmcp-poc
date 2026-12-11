"use client";

// Declarative WebMCP tool: the browser turns this <form> into the
// `subscribe_newsletter` tool from its `toolname`, `tooldescription` and
// `toolparamdescription` attributes. There is no `toolautosubmit`, so an agent
// only fills the form: the user reviews it and presses the button.

import { useState, type FormEvent } from "react";
import { ShopError } from "@/lib/errors";
import { startCall } from "@/lib/agentLog";
import { subscribeNewsletter } from "@/lib/newsletter";
import styles from "@/app/page.module.css";

type Outcome = { ok: true; email: string; byAgent: boolean } | { ok: false; message: string };

export function NewsletterForm() {
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const native = event.nativeEvent as SubmitEvent;
    const byAgent = native.agentInvoked === true;
    const data = new FormData(event.currentTarget);
    // Declarative tools bypass `execute`, so log agent submissions here.
    const finish = byAgent ? startCall("subscribe_newsletter", Object.fromEntries(data)) : null;
    try {
      const result = subscribeNewsletter(data.get("email"), data.get("topic"));
      setOutcome({ ok: true, email: result.email, byAgent });
      finish?.({ ok: true, output: result });
      if (byAgent) native.respondWith?.(Promise.resolve(result));
    } catch (error) {
      if (!(error instanceof ShopError)) throw error;
      setOutcome({ ok: false, message: error.message });
      finish?.({ ok: false, output: error.message });
      if (byAgent) native.respondWith?.(Promise.reject(error));
    }
  }

  return (
    <section className={styles.newsletterBand} aria-labelledby="newsletter-title">
      <div className={styles.newsletterText}>
        <h2 id="newsletter-title" className={styles.sectionTitle}>
          Recibe nuestras novedades
        </h2>
        <p>Nuevos orígenes, ofertas y guías de preparación. Sin spam: un correo al mes.</p>
      </div>
      <form
        className={styles.newsletter}
        onSubmit={onSubmit}
        toolname="subscribe_newsletter"
        tooldescription="Subscribes an email address to the shop newsletter on one topic. The user reviews the filled form and submits it."
      >
        <label htmlFor="newsletter-email" className={styles.visuallyHidden}>
          Email
        </label>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="tu@email.com"
          toolparamdescription="Email address to subscribe"
        />
        <label htmlFor="newsletter-topic" className={styles.visuallyHidden}>
          Tema
        </label>
        <select id="newsletter-topic" name="topic" toolparamdescription="Newsletter topic">
          <option value="novedades">Novedades</option>
          <option value="ofertas">Ofertas</option>
          <option value="guias">Guías de preparación</option>
        </select>
        <button type="submit" className={styles.primaryButton}>
          Suscribirme
        </button>
      </form>
      {outcome?.ok && (
        <p role="status" className={styles.success}>
          Suscrito: {outcome.email}
          {outcome.byAgent && " (rellenado por un agente)"}
        </p>
      )}
      {outcome && !outcome.ok && (
        <p role="alert" className={styles.alert}>
          {outcome.message}
        </p>
      )}
    </section>
  );
}
