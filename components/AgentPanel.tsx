"use client";

// The demo's window into WebMCP: a floating button that opens a side panel
// with the live log of tool calls and the tool inspector. The panel stays
// mounted when closed, because it hosts the tools of every page.

import { useEffect, useState, useSyncExternalStore } from "react";
import { clearEntries, getEntries, getServerEntries, subscribe, type CallEntry } from "@/lib/agentLog";
import { GlobalTools } from "./GlobalTools";
import { ToolInspector } from "./ToolInspector";
import styles from "./agent.module.css";

type Tab = "activity" | "tools";

const time = new Intl.DateTimeFormat("es-ES", { timeStyle: "medium" });
const STATUS_LABEL = { pending: "esperando", ok: "ok", error: "error" } as const;

export function AgentPanel() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("activity");
  const entries = useSyncExternalStore(subscribe, getEntries, getServerEntries);
  const pending = entries.filter((e) => e.status === "pending").length;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={styles.fab}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="agent-panel"
      >
        <span aria-hidden="true">🤖</span> WebMCP
        {entries.length > 0 && (
          <span className={pending ? styles.fabBadgePending : styles.fabBadge} aria-label={`${entries.length} llamadas`}>
            {entries.length}
          </span>
        )}
      </button>

      <aside id="agent-panel" className={open ? styles.panelOpen : styles.panel} aria-label="Panel del agente" aria-hidden={!open}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Agente · WebMCP</h2>
            <GlobalTools />
          </div>
          <button type="button" className={styles.close} onClick={() => setOpen(false)} aria-label="Cerrar panel">
            ✕
          </button>
        </div>

        <div role="tablist" aria-label="Vistas del panel" className={styles.tabs}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "activity"}
            className={tab === "activity" ? styles.tabActive : styles.tab}
            onClick={() => setTab("activity")}
          >
            Actividad {entries.length > 0 && <span className={styles.tabCount}>{entries.length}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "tools"}
            className={tab === "tools" ? styles.tabActive : styles.tab}
            onClick={() => setTab("tools")}
          >
            Herramientas
          </button>
        </div>

        <div className={styles.panelBody}>
          <div hidden={tab !== "activity"}>
            <ActivityLog entries={entries} />
          </div>
          <div hidden={tab !== "tools"}>
            <ToolInspector />
          </div>
        </div>
      </aside>
    </>
  );
}

function ActivityLog({ entries }: { entries: readonly CallEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className={styles.empty}>
        Aún no hay llamadas. Cuando un agente use las herramientas de la página, aparecerán aquí en directo.
      </p>
    );
  }
  return (
    <>
      <div className={styles.logToolbar}>
        <span>{entries.length} llamadas</span>
        <button type="button" className={styles.linkButton} onClick={clearEntries}>
          Limpiar
        </button>
      </div>
      <ol className={styles.log} aria-live="polite">
        {entries.map((entry) => (
          <li key={entry.id} className={styles.logEntry}>
            <details>
              <summary>
                <span className={styles[`dot_${entry.status}`]} aria-hidden="true" />
                <code className={styles.logTool}>{entry.tool}</code>
                <span className={styles[`status_${entry.status}`]}>{STATUS_LABEL[entry.status]}</span>
                <span className={styles.logMeta}>
                  {time.format(entry.startedAt)}
                  {entry.durationMs !== null && ` · ${entry.durationMs} ms`}
                </span>
              </summary>
              <div className={styles.logDetail}>
                <span className={styles.logLabel}>Entrada</span>
                <pre>{entry.input}</pre>
                {entry.status !== "pending" && (
                  <>
                    <span className={styles.logLabel}>{entry.status === "ok" ? "Resultado" : "Error"}</span>
                    <pre>{entry.output}</pre>
                  </>
                )}
              </div>
            </details>
          </li>
        ))}
      </ol>
    </>
  );
}
