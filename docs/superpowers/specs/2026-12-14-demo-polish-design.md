# Demo polish — design

## Intent

Make agent activity visible to a talk audience and make demo runs repeatable.

## Goals

1. **Highlight what the agent touches.** When a traced tool call finishes OK, the affected UI glows for ~1.5 s (accent ring). With `prefers-reduced-motion`, only the outline changes. Map: cart tools → cart and the product card; product/review tools → card; search → catalog; orders → list or order card; `open_page` → nav link; newsletter → newsletter band. Inspector calls highlight too.
2. **Tool-list changes in Activity.** Each `toolchange` after the first load adds a log line listing tools added and removed (`+ checkout · − list_orders`), styled apart from calls.
3. **"Reset demo" button** in the panel: shop back to load state (cart, coupon, orders, stock, order counter) and an empty log; language kept. A waiting checkout is rejected with an explanatory error.

## Non-goals

No change to tool names, schemas or results. No persistence.

## Approaches

One sensible way each, on existing pieces: every tool already goes through `traced()` → `lib/agentLog.ts`; `ToolInspector` already listens to `toolchange`. Alternatives (wrapping each tool's UI, a separate event bus, page reload for reset) add plumbing or lose state the switch must keep.

## Design

- `lib/agentLog.ts`: entries become a union, `CallEntry` (`kind: "call"`) and `ToolsEntry` (`kind: "tools"`, `added`, `removed`, `at`); `logToolChange(added, removed)`; `onCallFinished(listener)`.
- `lib/agentTargets.ts`: `highlightTargets(tool, inputJson): string[]` → `data-agent` keys (`cart`, `catalog`, `product:SKU`, `orders`, `order:ID`, `nav:/path`, `newsletter`); `diffTools(prev, next)`.
- `lib/shop.ts`: `resetShop()`.
- `components/modelContext.ts`: `watchTools(onTools)` (late-API detection moved out of `ToolInspector`).
- `components/AgentHighlighter.tsx`, `components/ToolChangeLog.tsx`, reset button in `AgentPanel`; `data-agent` attributes on targets; global `.agent-glow` class in `globals.css`.
