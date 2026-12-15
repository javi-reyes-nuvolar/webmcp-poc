// Live log of WebMCP tool calls, shown in the agent panel during demos.
// Every tool's `execute` goes through `startCall` (see components/traced.ts),
// so calls from a browser agent and from the in-page inspector both appear.

export type CallStatus = "pending" | "ok" | "error";
export type CallEntry = {
  kind: "call";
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

/** The page's tool list changed: tools that appeared and disappeared. */
export type ToolsEntry = { kind: "tools"; id: number; added: string[]; removed: string[]; at: number };
/** An agent cancelled a running tool call (the WebMCP `toolcancel` event). */
export type CancelEntry = { kind: "cancel"; id: number; tool: string; at: number };
export type LogEntry = CallEntry | ToolsEntry | CancelEntry;

const MAX_ENTRIES = 50;

let entries: readonly LogEntry[] = [];
const finishedListeners = new Set<(entry: CallEntry) => void>();
/** Tool-list changes before this time are the fallout of a reset, not news. */
let quietUntil = 0;
const RESET_QUIET_MS = 400;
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
    kind: "call",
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
    const done: CallEntry = {
      ...entry,
      status: ok ? "ok" : "error",
      output: toText(output),
      durationMs: Date.now() - startedAt,
    };
    // After a reset the entry is gone and stays gone.
    entries = entries.map((e) => (e.id === id ? done : e));
    notify();
    if (ok) finishedListeners.forEach((listener) => listener(done));
  };
}

/** Records a change of the page's tool list; nothing when both lists are empty. */
export function logToolChange(added: string[], removed: string[]) {
  if (!added.length && !removed.length) return;
  if (Date.now() < quietUntil) return;
  entries = [{ kind: "tools" as const, id: nextId++, added, removed, at: Date.now() }, ...entries].slice(0, MAX_ENTRIES);
  notify();
}

/** Records that an agent cancelled a call of `tool`. */
export function logCancel(tool: string) {
  entries = [{ kind: "cancel" as const, id: nextId++, tool, at: Date.now() }, ...entries].slice(0, MAX_ENTRIES);
  notify();
}

/** Calls `listener` with every call that finishes successfully. */
export function onCallFinished(listener: (entry: CallEntry) => void) {
  finishedListeners.add(listener);
  return () => {
    finishedListeners.delete(listener);
  };
}

export const getEntries = () => entries;
export const isCall = (entry: LogEntry): entry is CallEntry => entry.kind === "call";
const NO_ENTRIES: readonly LogEntry[] = [];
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

/**
 * Empties the log for a demo reset. Calls still pending stay out when they
 * settle, and the tool-list change the reset itself causes (cart emptied, so
 * cart tools go) is not logged; calls made right after the reset are.
 */
export function resetLog() {
  entries = [];
  quietUntil = Date.now() + RESET_QUIET_MS;
  notify();
}
