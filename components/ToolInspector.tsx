"use client";

// Plays the role of the agent: discovers the page's tools with getTools()
// and calls them with executeTool(), exactly as a browser agent would.
// Lets you try the PoC without any LLM or extension.

import { useEffect, useState } from "react";
import styles from "@/app/page.module.css";

type LogEntry = { id: number; tool: string; input: string; output: string; ok: boolean };

const pretty = (raw: unknown) => {
  if (typeof raw !== "string") return JSON.stringify(raw, null, 2) ?? String(raw);
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
};

export function ToolInspector() {
  const [tools, setTools] = useState<WebMCP.Tool[]>([]);
  const [selected, setSelected] = useState("");
  const [input, setInput] = useState("{}");
  const [log, setLog] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState(false);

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
    // The API can show up after hydration (extension or late polyfill).
    const timer = attach() ? undefined : setInterval(() => attach() && clearInterval(timer), 500);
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
      setLog((l) => [{ id: Date.now(), tool: current.name, input, output: "El input no es JSON válido", ok: false }, ...l]);
      return;
    }
    setBusy(true);
    let output: string;
    let ok = true;
    try {
      const raw = await context.executeTool(current, parsed);
      output = pretty(raw);
      ok = !output.includes('"isError": true');
    } catch (error) {
      output = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      ok = false;
    }
    setLog((l) => [{ id: Date.now(), tool: current.name, input, output, ok }, ...l].slice(0, 20));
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
