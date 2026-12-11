// Live log of WebMCP tool calls, shown in the agent panel during demos.
// Every tool's `execute` goes through `startCall` (see components/traced.ts),
// so calls from a browser agent and from the in-page inspector both appear.

export type CallStatus = "pending" | "ok" | "error";
export type CallEntry = {
  id: number;
  tool: string;
  /** Input as JSON text. */
  input: string;
  status: CallStatus;
  /** Result data or error message as text; empty while pending. */
  output: string;
  startedAt: number;
  durationMs: number | null;
};

const MAX_ENTRIES = 50;

let entries: readonly CallEntry[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

function toText(value: unknown): string {
  if (typeof value === "string") return value;
  // Show the data of a structured result, not its MCP wrapper.
  if (value && typeof value === "object" && "structuredContent" in value) {
    return JSON.stringify((value as { structuredContent: unknown }).structuredContent);
  }
  return JSON.stringify(value) ?? "";
}

/** Records a call as pending and returns the function that settles it. */
export function startCall(tool: string, input: unknown): (result: { ok: boolean; output: unknown }) => void {
  const id = nextId++;
  const startedAt = Date.now();
  const entry: CallEntry = {
    id,
    tool,
    input: JSON.stringify(input ?? {}),
    status: "pending",
    output: "",
    startedAt,
    durationMs: null,
  };
  entries = [entry, ...entries].slice(0, MAX_ENTRIES);
  notify();
  return ({ ok, output }) => {
    entries = entries.map((e) =>
      e.id === id
        ? { ...e, status: ok ? "ok" : "error", output: toText(output), durationMs: Date.now() - startedAt }
        : e,
    );
    notify();
  };
}

export const getEntries = () => entries;
const NO_ENTRIES: readonly CallEntry[] = [];
export const getServerEntries = () => NO_ENTRIES;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearEntries() {
  entries = [];
  notify();
}
