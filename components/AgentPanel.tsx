"use client";

// The demo's window into WebMCP: a floating button that opens a side panel
// with the live log of tool calls and the tool inspector. The panel stays
// mounted when closed, because it hosts the tools of every page.

import { useEffect, useState, useSyncExternalStore } from "react";
import { clearEntries, getEntries, getServerEntries, isCall, resetLog, subscribe, type LogEntry } from "@/lib/agentLog";
import { resetShop } from "@/lib/shop";
import { formatTime } from "@/lib/i18n/format";
import { useLocale } from "@/lib/i18n/locale";
import { usePlural, useT } from "@/lib/i18n/messages";
import { AgentActivityToast } from "./AgentActivityToast";
import { AgentHighlighter } from "./AgentHighlighter";
import { GlobalTools } from "./GlobalTools";
import { ToolChangeLog } from "./ToolChangeLog";
import { ToolInspector } from "./ToolInspector";
import styles from "./agent.module.css";

type Tab = "activity" | "tools";

const STATUS_KEY = { pending: "agent.pending", ok: "agent.ok", error: "agent.failed" } as const;

export function AgentPanel() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("activity");
  const entries = useSyncExternalStore(subscribe, getEntries, getServerEntries);
  const calls = entries.filter(isCall);
  const pending = calls.filter((e) => e.status === "pending").length;
  const t = useT();
  const tp = usePlural();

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
      <AgentHighlighter />
      <ToolChangeLog />
      <AgentActivityToast />
      <button
        type="button"
        className={styles.fab}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="agent-panel"
      >
        <span aria-hidden="true">🤖</span> WebMCP
        {calls.length > 0 && (
          <span className={pending ? styles.fabBadgePending : styles.fabBadge} aria-label={tp("agent.calls", calls.length)}>
            {calls.length}
          </span>
        )}
      </button>

      <aside id="agent-panel" className={open ? styles.panelOpen : styles.panel} aria-label={t("agent.panel")} aria-hidden={!open}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>{t("agent.title")}</h2>
            <GlobalTools />
          </div>
          <button type="button" className={styles.close} onClick={() => setOpen(false)} aria-label={t("agent.closePanel")}>
            ✕
          </button>
        </div>

        <div role="tablist" aria-label={t("agent.views")} className={styles.tabs}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "activity"}
            className={tab === "activity" ? styles.tabActive : styles.tab}
            onClick={() => setTab("activity")}
          >
            {t("agent.activity")} {calls.length > 0 && <span className={styles.tabCount}>{calls.length}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "tools"}
            className={tab === "tools" ? styles.tabActive : styles.tab}
            onClick={() => setTab("tools")}
          >
            {t("agent.tools")}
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

function resetDemo() {
  resetShop();
  resetLog();
}

function ActivityLog({ entries }: { entries: readonly LogEntry[] }) {
  const t = useT();
  const tp = usePlural();
  const locale = useLocale();
  const calls = entries.filter(isCall).length;
  const toolbar = (
    <div className={styles.logToolbar}>
      <span>{tp("agent.calls", calls)}</span>
      <span className={styles.logActions}>
        {entries.length > 0 && (
          <button type="button" className={styles.linkButton} onClick={clearEntries}>
            {t("agent.clear")}
          </button>
        )}
        <button type="button" className={styles.resetButton} onClick={resetDemo}>
          {t("agent.reset")}
        </button>
      </span>
    </div>
  );
  if (entries.length === 0) {
    return (
      <>
        {toolbar}
        <p className={styles.empty}>{t("agent.empty")}</p>
      </>
    );
  }
  return (
    <>
      {toolbar}
      <ol className={styles.log} aria-live="polite">
        {entries.map((entry) =>
          entry.kind === "cancel" ? (
            <li key={entry.id} className={styles.toolsEntry}>
              <span className={styles.logLabel}>{t("agent.cancelEntry")}</span>
              <code className={styles.toolRemoved}>{entry.tool}</code>
              <span className={styles.logMeta}>{formatTime(locale, entry.at)}</span>
            </li>
          ) : entry.kind === "tools" ? (
            <li key={entry.id} className={styles.toolsEntry}>
              <span className={styles.logLabel}>{t("agent.toolsChanged")}</span>
              <span className={styles.toolsDiff}>
                {entry.added.map((name) => (
                  <code key={`+${name}`} className={styles.toolAdded}>
                    + {name}
                  </code>
                ))}
                {entry.removed.map((name) => (
                  <code key={`-${name}`} className={styles.toolRemoved}>
                    − {name}
                  </code>
                ))}
              </span>
              <span className={styles.logMeta}>{formatTime(locale, entry.at)}</span>
            </li>
          ) : (
            <li key={entry.id} className={styles.logEntry}>
            <details>
              <summary>
                <span className={styles[`dot_${entry.status}`]} aria-hidden="true" />
                <code className={styles.logTool}>{entry.tool}</code>
                <span className={styles[`status_${entry.status}`]}>{t(STATUS_KEY[entry.status])}</span>
                <span className={styles.logMeta}>
                  {formatTime(locale, entry.startedAt)}
                  {entry.durationMs !== null && ` · ${entry.durationMs} ms`}
                </span>
              </summary>
              <div className={styles.logDetail}>
                <span className={styles.logLabel}>{t("agent.input")}</span>
                <pre>{entry.input}</pre>
                {entry.status !== "pending" && (
                  <>
                    <span className={styles.logLabel}>{entry.status === "ok" ? t("agent.result") : t("agent.error")}</span>
                    <pre>{entry.output}</pre>
                  </>
                )}
              </div>
            </details>
            </li>
          ),
        )}
      </ol>
    </>
  );
}
