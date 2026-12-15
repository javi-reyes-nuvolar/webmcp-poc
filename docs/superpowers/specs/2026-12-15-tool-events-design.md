# Tool events — design

Approved 2026-12-15. Small change.

## Intent

Show in the talks that a page can learn, through the WebMCP standard alone, when an agent uses its tools: the `toolactivated` and `toolcancel` events of `document.modelContext`. Checked live: Chrome 158 fires `toolactivated` natively (`toolName: "get_cart"` from chrome-devtools-mcp) and exposes `ontoolcancel`. `waitForToolsUntil` is not available in Chrome 158 and is not implemented (decided with the user); the README explains the gap.

## Goals

- `AgentActivityToast`: above the WebMCP button, visible with the panel closed.
  - On `toolactivated`: "🤖 El agente usa `<tool>`" / "🤖 The agent is using `<tool>`".
  - Stays while a call of that tool is pending in the activity log, and at least 1.5 s.
  - On `toolcancel`: "`<tool>` cancelada" / "`<tool>` cancelled" for 2 s.
  - No motion under `prefers-reduced-motion`.
- Activity log: a "cancelled" entry, rendered like the tool-list change entries.
- `watchToolEvents()` in `components/modelContext.ts`, with the same late-API detection as `watchTools()`.
- `traced()` stays: the events carry only the tool name, not input or result.
- README: events paragraph; `waitForToolsUntil` note (standard form of what `settled()` does; missing in Chrome 158, so the page waits on its own).

## Non-goals

- No `waitForToolsUntil` code, not even feature-detected.
- No replacement of `traced()`.

## Approaches

1. Toast driven by the standard events plus the log's pending calls (picked): standard signal for start and cancel; the log only says when the call is over, which the standard has no event for.
2. Toast driven only by `traced()`: works, but shows nothing of the standard.
3. Toast for a fixed time after `toolactivated`: a pending `checkout` would look finished.

## Left to the builder

Toast styling (match the panel's dark style), exact copy.
