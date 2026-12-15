# Tool Events Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a toast when an agent uses a tool, driven by the WebMCP `toolactivated`/`toolcancel` events, and log cancellations.

**Architecture:** Pure toast logic in `lib/agentActivity.ts` (tested); `watchToolEvents()` in `components/modelContext.ts`; `components/AgentActivityToast.tsx` mounted from `AgentPanel`. `lib/agentLog.ts` gains a `cancel` entry.

**Tech Stack:** Next 16, React 19, TypeScript, CSS modules, Vitest.

**Spec:** docs/superpowers/specs/2026-12-15-tool-events-design.md

## Global Constraints

- Minimum visible time after `toolactivated`: 1500 ms. Cancelled message: 2000 ms.
- All copy in `lib/i18n/messages.ts`, `es` and `en`.
- No new dependencies; no `npx` tools outside the project.
- Do not change `traced()`, `toolSync.ts` or `lib/shop.ts`.

## Review Focus

1. Two different tools activated back to back: the toast shows the latest one, not a stale one.
2. A `checkout` waiting for the user keeps the toast on beyond 1.5 s and it goes when the call settles.
3. `toolcancel` for a tool with no log entry (e.g. declarative form) still shows the cancelled message and logs it.
4. `resetLog()` / "Limpiar" while a toast is up: no crash; the toast ends by its timer.
5. API not present (no `document.modelContext`): no errors, no toast.

---

### Task 1: Toast state and cancel log entry

**Files:** Create `lib/agentActivity.ts`, `lib/agentActivity.test.ts`; Modify `lib/agentLog.ts`, `lib/agentLog.test.ts`

**Interfaces — Produces:**
- `type ActivityEvent = { kind: "active" | "cancelled"; tool: string; at: number }`
- `const MIN_ACTIVE_MS = 1500; const CANCELLED_MS = 2000`
- `activityToast(event: ActivityEvent | null, pendingTools: readonly string[], now: number): { kind: "active" | "cancelled"; tool: string } | null`
- `msUntilChange(event: ActivityEvent | null, pendingTools: readonly string[], now: number): number | null` (when the result of `activityToast` can next change by time alone; null when only a pending change can end it, or nothing is shown)
- agentLog: `type CancelEntry = { kind: "cancel"; id: number; tool: string; at: number }`, `LogEntry = CallEntry | ToolsEntry | CancelEntry`, `logCancel(tool: string): void`

- [ ] **Step 1: Tests** — `activityToast`: null event → null; active at t0 → shown at t0+1499, null at t0+1500 with no pending; shown at t0+5000 while `pendingTools` includes the tool; a pending call of another tool does not keep it; cancelled shown until t0+1999, null at t0+2000. `msUntilChange`: active, no pending, now=t0+500 → 1000; active with pending past 1.5 s → null; cancelled now=t0 → 2000; null event → null. `logCancel("checkout")` adds `{kind:"cancel", tool:"checkout"}` newest first; `isCall` false for it; capped at 50 with the rest.
- [ ] **Step 2: Run** `npx vitest run lib/agentActivity.test.ts lib/agentLog.test.ts` — Expected: FAIL (module/function missing).
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Re-run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: add tool activity toast state and cancel log entries`

### Task 2: Event subscription, toast and log rendering

**Files:** Modify `components/modelContext.ts`, `components/AgentPanel.tsx`, `components/agent.module.css`, `lib/i18n/messages.ts`; Create `components/AgentActivityToast.tsx`

**Interfaces — Consumes:** Task 1 exports. **Produces:** `watchToolEvents(handlers: { activated(tool: string): void; cancelled(tool: string): void }): () => void`.

- [ ] **Step 1:** `watchToolEvents` attaches `toolactivated`/`toolcancel` listeners reading `event.toolName`; same 500 ms × 20 detection as `watchTools` (share the detection helper).
- [ ] **Step 2:** `AgentActivityToast`: holds the latest `ActivityEvent`; on `cancelled` also calls `logCancel`; reads pending tool names from the log store; re-renders on a timer from `msUntilChange`; renders `role="status"` with keys `agent.using` ("🤖 El agente usa {tool}" / "🤖 The agent is using {tool}") and `agent.cancelled` ("{tool} cancelada" / "{tool} cancelled"), `aria-live="polite"`. Mounted in `AgentPanel` next to `ToolChangeLog`.
- [ ] **Step 3:** Log renders `cancel` entries like `tools` entries with label key `agent.cancelEntry` ("Cancelada" / "Cancelled") and the tool in `<code>`.
- [ ] **Step 4:** CSS: toast fixed above `.fab` (right 24px, bottom ~84px), panel colours, fade-in; none under reduced motion; hidden while the panel is open on narrow screens is not required.
- [ ] **Step 5:** Ruling-friendly extra: inspector "Cancelar"/"Cancel" button while a call runs, aborting `executeTool` through an `AbortController` signal, so `toolcancel` can be shown live. Key `inspector.cancel`.
- [ ] **Step 6: Verify** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` — clean. Live: toast on an `execute_webmcp_tool` call; inspector checkout + Cancel → cancelled toast and log line (if Chrome fires `toolcancel` for `executeTool` aborts).
- [ ] **Step 7: Commit** `feat: show a toast when an agent uses a tool`

### Task 3: README

- [ ] **Step 1:** Demo aids: toast and cancelled line, driven by `toolactivated`/`toolcancel`. Design decisions: `waitForToolsUntil` note. Inspector paragraph: Cancel button.
- [ ] **Step 2: Commit** `docs: describe the tool events`
