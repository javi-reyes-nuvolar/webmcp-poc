"use client";

// Plays the role of the agent: discovers the page's tools with getTools()
// and calls them with executeTool(), exactly as a browser agent would.
// Lets you try the PoC without any LLM or extension. Calls also appear in the
// panel's activity log, because every tool is traced.

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/messages";
import styles from "./agent.module.css";

// executeTool() resolves with the tool result serialized as a JSON string.
const parse = (raw: unknown): unknown => {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
};

const pretty = (value: unknown) => (typeof value === "string" ? value : (JSON.stringify(value, null, 2) ?? String(value)));

// Reads the `isError` flag of the result itself, so text that merely mentions
// "isError" inside a successful result is not mistaken for a failure.
const isErrorResult = (value: unknown) =>
  typeof value === "object" && value !== null && (value as { isError?: unknown }).isError === true;

// How long to wait for a late `document.modelContext` (extension or polyfill).
const DETECT_INTERVAL_MS = 500;
const DETECT_ATTEMPTS = 20;

type LastRun = { tool: string; output: string; ok: boolean };

export function ToolInspector() {
  const [tools, setTools] = useState<WebMCP.Tool[]>([]);
  const [selected, setSelected] = useState("");
  const [input, setInput] = useState("{}");
  const [lastRun, setLastRun] = useState<LastRun | null>(null);
  const [busy, setBusy] = useState(false);
  const t = useT();

  useEffect(() => {
    let cancelled = false;
    let detach = () => {};
    const attach = () => {
      const context = document.modelContext;
      if (!context) return false;
      const refresh = () =>
        context.getTools().then((list) => {
          if (!cancelled) setTools(list);
        });
      context.addEventListener("toolchange", refresh);
      detach = () => context.removeEventListener("toolchange", refresh);
      refresh();
      return true;
    };
    // The API can show up after hydration (extension or late polyfill); stop
    // looking after 10 s, like use-webmcp-tool does.
    let attempts = 0;
    const timer = attach()
      ? undefined
      : setInterval(() => {
          if (attach() || ++attempts >= DETECT_ATTEMPTS) clearInterval(timer);
        }, DETECT_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
      detach();
    };
  }, []);

  const current = tools.find((t) => t.name === selected) ?? tools[0];

  async function run() {
    const context = document.modelContext;
    if (!context || !current) return;
    let parsed: object;
    try {
      parsed = JSON.parse(input || "{}");
    } catch {
      setLastRun({ tool: current.name, output: t("inspector.badJson"), ok: false });
      return;
    }
    setBusy(true);
    try {
      const result = parse(await context.executeTool(current, parsed));
      setLastRun({ tool: current.name, output: pretty(result), ok: !isErrorResult(result) });
    } catch (error) {
      setLastRun({
        tool: current.name,
        output: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
        ok: false,
      });
    }
    setBusy(false);
  }

  if (tools.length === 0) return <p className={styles.empty}>{t("inspector.none")}</p>;

  return (
    <div className={styles.inspector}>
      <p className={styles.hint}>
        {t("inspector.hint")} <code>document.modelContext.getTools()</code>.
      </p>
      <ul className={styles.toolList} data-testid="tool-list">
        {tools.map((tool) => (
          <li key={tool.name}>
            <button
              type="button"
              className={tool.name === current?.name ? styles.toolActive : styles.tool}
              onClick={() => {
                setSelected(tool.name);
                setInput("{}");
                setLastRun(null);
              }}
            >
              <code>{tool.name}</code>
              <span className={styles.tags}>
                {tool.annotations?.readOnlyHint && <span className={styles.tag}>{t("inspector.readOnly")}</span>}
                {tool.annotations?.consequentialHint && <span className={styles.tagWarn}>{t("inspector.consequential")}</span>}
                {tool.annotations?.untrustedContentHint && <span className={styles.tagWarn}>{t("inspector.untrusted")}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {current && (
        <div className={styles.runner}>
          <p>{current.description}</p>
          {current.inputSchema && (
            <details>
              <summary>inputSchema</summary>
              <pre>{JSON.stringify(current.inputSchema, null, 2)}</pre>
            </details>
          )}
          {current.outputSchema && (
            <details>
              <summary>outputSchema</summary>
              <pre>{JSON.stringify(current.outputSchema, null, 2)}</pre>
            </details>
          )}
          <label htmlFor="tool-input">{t("inspector.input")}</label>
          <textarea id="tool-input" rows={3} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
          <button type="button" className={styles.run} onClick={run} disabled={busy}>
            {busy ? t("inspector.running") : t("inspector.run", { tool: current.name })}
          </button>
          {lastRun && lastRun.tool === current.name && (
            <pre className={lastRun.ok ? styles.result : styles.resultError} data-testid="tool-result">
              {lastRun.output}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
