# WebMCP proof of concept in Next.js

A demo coffee-gear shop that exposes its actions as [WebMCP](https://webmachinelearning.github.io/webmcp/) tools, so an AI agent running in the browser can search the catalog, manage the cart and request a checkout by calling functions instead of clicking through the interface.

WebMCP is an experimental browser API (`document.modelContext`). It is a W3C Community Group draft, not a standard, and it has changed in almost every Chrome release. This project targets the draft of 8 December 2026, Chrome 159+ and `use-webmcp-tool` 0.4.0; expect it to break with later versions. Background and sources are in [docs/webmcp-report.md](docs/webmcp-report.md).

## Run it

Requires Node.js 22.12 or later (24 recommended).

```bash
npm install
npm run dev -- --port 3411
```

Open <http://localhost:3411>. The port is not special, but [.mcp.json](.mcp.json) and the examples below assume 3411.

The UI is in Spanish. Tool names, descriptions and error messages are in English because agents read them.

## Tools

| Tool | Kind | Registered |
|---|---|---|
| `search_products` | read-only | always |
| `get_cart` | read-only | always |
| `add_to_cart` | write | always |
| `remove_from_cart` | write | while the cart has items |
| `clear_cart` | write | while the cart has items |
| `checkout` | consequential | while the cart has items |

`checkout` does not place the order. The page shows a confirmation prompt and the call stays pending until the user accepts or declines; it is also rejected if the cart changes while waiting. This is a demo: no payment is taken.

## Try the tools

There are three ways, from least to most setup.

**In the page, in any browser.** The "Inspector de herramientas" panel plays the agent: it lists the tools with `getTools()` and runs them with `executeTool()`. Where the browser has no native WebMCP, `@w3c/webmcp-polyfill` provides the API. The polyfill lets the page register and run tools, but it does not connect them to any real agent.

**In Chrome DevTools, with the native API.** In Chrome 159 or later, enable `chrome://flags/#enable-webmcp-testing`, restart, open the page and go to DevTools → Application → WebMCP → "Run tool".

**From Claude Code.** [.mcp.json](.mcp.json) configures `chrome-devtools-mcp` with its experimental WebMCP tools (`list_webmcp_tools`, `execute_webmcp_tool`). It starts its own Chrome with a temporary profile and native WebMCP enabled, with usage statistics and CrUX lookups turned off.

1. Keep the dev server running on port 3411.
2. Open Claude Code in this folder and approve the `chrome-devtools` server when asked.
3. Ask for something like: "open http://localhost:3411, list the WebMCP tools and add two V60 brewers to the cart".

`execute_webmcp_tool` takes its `input` as a JSON string, not an object.

An agent that drives the whole browser, as this one does, can also click the confirmation button itself. The confirmation prompt only guarantees a human decision for agents that are limited to calling tools.

## How it is built

| File | Role |
|---|---|
| [lib/shop.ts](lib/shop.ts) | The single application service: catalog, stock, cart, orders and all validation. The buttons, the tools and the tests all call it. |
| [components/ShopTools.tsx](components/ShopTools.tsx) | WebMCP adapter. One `useWebMCP` hook per tool, each delegating to `lib/shop.ts`. |
| [components/Shop.tsx](components/Shop.tsx) | The shop UI, including the checkout confirmation prompt. |
| [components/ToolInspector.tsx](components/ToolInspector.tsx) | The in-page inspector. |
| [instrumentation-client.ts](instrumentation-client.ts) | Loads the polyfill before hydration. It never replaces a native implementation. |

Three decisions are worth knowing before changing the code:

- **Validation lives in code, not in the schema.** WebMCP does not enforce `inputSchema`, so `lib/shop.ts` takes `unknown` inputs and checks them. Failures are returned to the agent as `isError` results with a message it can act on.
- **The page enforces confirmation.** `consequentialHint` is a hint the agent may ignore, so the `checkout` tool calls `requestCheckout()`, which settles only on the user's answer.
- **Tools answer after the tool list is up to date.** The three cart-dependent tools are registered by React effects, slightly after the cart changes. Tools that change the cart wait for that before responding (2 s at most), so an agent never reads a stale list.

State is in memory in the browser tab: reloading the page resets stock, cart and orders. There is no backend, authentication or persistence.

## Checks

```bash
npm test           # unit tests for lib/shop.ts (Vitest)
npm run typecheck
npm run lint
npm run build
```

The WebMCP packages (`use-webmcp-tool`, `@w3c/webmcp-polyfill`, `webmcp-types`) are pinned to exact versions on purpose, because the API they follow is still changing. Upgrade them together and re-test the tools in a browser afterwards.
