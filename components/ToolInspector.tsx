"use client";

// Plays the role of the agent: discovers the page's tools with getTools()
// and calls them with executeTool(), exactly as a browser agent would.
// Lets you try the PoC without any LLM or extension.

import { useEffect, useRef, useState } from "react";
import styles from "@/app/page.module.css";

type LogEntry = { id: number; tool: string; input: string; output: string; ok: boolean };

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

export function ToolInspector() {
  const [tools, setTools] = useState<WebMCP.Tool[]>([]);
  const [selected, setSelected] = useState("");
  const [input, setInput] = useState("{}");
  const [log, setLog] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const nextLogId = useRef(0);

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

  const addLog = (entry: Omit<LogEntry, "id">) => {
    const id = nextLogId.current++;
    setLog((entries) => [{ ...entry, id }, ...entries].slice(0, 20));
  };

  async function run() {
    const context = document.modelContext;
    if (!context || !current) return;
    let parsed: object;
    try {
      parsed = JSON.parse(input || "{}");
    } catch {
      addLog({ tool: current.name, input, output: "El input no es JSON válido", ok: false });
      return;
    }
    setBusy(true);
    let output: string;
    let ok = true;
    try {
      const result = parse(await context.executeTool(current, parsed));
      output = pretty(result);
      ok = !isErrorResult(result);
    } catch (error) {
      output = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      ok = false;
    }
    addLog({ tool: current.name, input, output, ok });
    setBusy(false);
  }

  return (
    <section className={styles.panel} aria-labelledby="inspector-title">
      <h2 id="inspector-title">Inspector de herramientas</h2>
      <p className={styles.muted}>
        Lo que ve un agente en esta página: <code>document.modelContext.getTools()</code>.
      </p>

      {tools.length === 0 ? (
        <p className={styles.muted}>Sin herramientas registradas.</p>
      ) : (
        <>
          <ul className={styles.toolList} data-testid="tool-list">
            {tools.map((tool) => (
              <li key={tool.name}>
                <button
                  type="button"
                  className={tool.name === current?.name ? styles.toolActive : styles.tool}
                  onClick={() => {
                    setSelected(tool.name);
                    setInput("{}");
                  }}
                >
                  <code>{tool.name}</code>
                  {tool.annotations?.readOnlyHint && <span className={styles.tag}>solo lectura</span>}
                  {tool.annotations?.consequentialHint && <span className={styles.tagWarn}>con consecuencias</span>}
                  {tool.annotations?.untrustedContentHint && <span className={styles.tagWarn}>contenido no fiable</span>}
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
              <label htmlFor="tool-input">Input (JSON)</label>
              <textarea id="tool-input" rows={3} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
              <button type="button" className={styles.primary} onClick={run} disabled={busy}>
                Ejecutar {current.name}
              </button>
            </div>
          )}
        </>
      )}

      {log.length > 0 && (
        <ol className={styles.log} data-testid="tool-log">
          {log.map((entry) => (
            <li key={entry.id} className={entry.ok ? undefined : styles.logError}>
              <code>
                {entry.tool}({entry.input})
              </code>
              <pre>{entry.output}</pre>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
