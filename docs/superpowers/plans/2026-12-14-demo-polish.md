# Demo Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Highlight agent-touched UI, log tool-list changes, add a demo reset.
**Architecture:** Pure helpers in `lib/` (tested), thin client components subscribing to `lib/agentLog.ts`.
**Tech Stack:** Next 16, React 19, Vitest, CSS. No new deps.
**Spec:** `docs/superpowers/specs/2026-12-14-demo-polish-design.md`

## Global Constraints

- Zero new dependencies; tools' names, schemas and results unchanged.
- All new copy in both `es` and `en` dictionaries.
- Never call `subscribe_newsletter` or `checkout` through chrome-devtools-mcp (both wait on the user).

## Review Focus

- Reset while a checkout waits: promise rejects; the rejection's log entry must not survive the cleared log. Test in Task 2 (rejection) and live in Task 4.
- Malformed tool input JSON in the log (e.g. `"{"`): `highlightTargets` returns cart/catalog defaults, never throws. Test in Task 1.
- Lower-case or spaced SKU (`" gr-100 "`): key is `product:GR-100`. Test in Task 1.
- Failed calls (`status: "error"`): no highlight. Test in Task 1 (`onCallFinished` only for ok).
- Unknown tool name: no targets. Test in Task 1.

---

### Task 1: Log entry kinds and target helpers
**Files:** Modify `lib/agentLog.ts`, `lib/agentLog.test.ts`; Create `lib/agentTargets.ts`, `lib/agentTargets.test.ts`
**Produces:** `LogEntry = CallEntry | ToolsEntry`; `logToolChange(added: string[], removed: string[]): void` (no-op when both empty); `onCallFinished(fn: (e: CallEntry) => void): () => void` (fires only for ok); `highlightTargets(tool: string, inputJson: string): string[]`; `diffTools(prev: string[], next: string[]): { added: string[]; removed: string[] }` (sorted).
- [ ] Tests: tools entry recorded newest-first with kind "tools"; empty diff logs nothing; onCallFinished fires for ok only; targets per tool incl. `" gr-100 "` → `product:GR-100`, malformed JSON safe, unknown tool → `[]`, `open_page {"page":"orders"}` → `nav:/pedidos`; diffTools sorted.
- [ ] Run → FAIL; implement; run → PASS; commit `feat: log tool-list changes and map tool calls to page targets`.

### Task 2: resetShop
**Files:** Modify `lib/shop.ts`, `lib/shop.test.ts`
**Produces:** `resetShop(): void`.
- [ ] Tests: after cart+coupon+order+stock change, reset → `getState()` equals fresh state (products stock restored, no orders, empty cart), next order id `DEMO-0001`; waiting checkout rejects with "The demo was reset; the order was not placed."
- [ ] Run → FAIL; implement; PASS; commit `feat: add a demo reset to the shop service`.

### Task 3: UI wiring
**Files:** Create `components/modelContext.ts`, `components/AgentHighlighter.tsx`, `components/ToolChangeLog.tsx`; Modify `AgentPanel.tsx`, `ToolInspector.tsx`, `Shop.tsx`, `Orders.tsx`, `SiteHeader.tsx`, `NewsletterForm.tsx`, `lib/i18n/messages.ts`, `app/globals.css`, `components/agent.module.css`
- [ ] `data-agent` attributes on targets; highlighter adds global `agent-glow` class for 1600 ms (restart on repeat); tool-change lines in Activity; reset button (`agent.reset`) calls `resetShop()` then clears the log on the next task.
- [ ] `npx vitest run && npm run typecheck && npm run lint` clean; commit `feat: highlight agent changes, show tool-list changes and add a demo reset`.

### Task 4: Docs and live check
- [ ] README "Try the tools": the three features. `npm run build` exit 0. Live: add_to_cart glows card+cart; open_page logs tool diff; reset clears all. Commit `docs: describe the demo aids`.
