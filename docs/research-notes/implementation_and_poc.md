# WebMCP: implementation and proof of concept (state as of 2026-12-09)

Research date: 2026-12-09. Reference versions observed that day:

- Spec: "Draft Community Group Report, 8 December 2026" (Web Machine Learning CG; not a W3C Standard) — [spec](https://webmachinelearning.github.io/webmcp/)
- Chrome channels (Mac): Stable 159.0.8154.59, Beta 160.0.8195.7 — [chromiumdash Stable](https://chromiumdash.appspot.com/fetch_releases?channel=Stable&platform=Mac&num=1), [chromiumdash Beta](https://chromiumdash.appspot.com/fetch_releases?channel=Beta&platform=Mac&num=1)
- npm (registry `latest` tags): `webmcp-types` 0.2.1 (2026-11-28), `@w3c/webmcp-polyfill` 0.2.1 (2026-11-30), `use-webmcp-tool` 0.4.0 (2026-11-23), `@mcp-b/global` / `@mcp-b/react-webmcp` / `@mcp-b/transports` / `usewebmcp` / `@mcp-b/webmcp-local-relay` / `@mcp-b/webmcp-polyfill` all 7.0.0 (2026-12-03), `chrome-devtools-mcp` 1.15.0 (2026-12-02), `@vueuse/core` 15.1.0 (2026-11-23), `@mcp-b/chrome-devtools-mcp` 3.0.0 (2026-05-29) — [npm registry](https://registry.npmjs.org/)

HEADLINE WARNING FOR THE REPORT WRITER: the entry point is now `document.modelContext`, NOT `navigator.modelContext`. `navigator.modelContext` was deprecated in Chrome 150 and removed in Chrome 152. `provideContext()`, `clearContext()`, `unregisterTool()` and the `toolparamtitle` attribute are all removed. Most 2025 / early-2026 blog posts and tutorials are therefore wrong today. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)

---

## 1. What is the exact current imperative API?

### Takeaway
The imperative API lives on `document.modelContext` with four methods (`registerTool`, `getTools`, `executeTool`, `waitForToolsUntil`) and three events (`toolchange`, `toolactivated`, `toolcancel`). Tools are unregistered by aborting an `AbortSignal` passed at registration; there is no `unregisterTool`, no `provideContext`, and no `requestUserInteraction` in the current IDL — confirmation is signalled to the agent through the `consequentialHint` annotation.

### Cited Findings

**Current WebIDL (spec draft dated 8 December 2026), copied verbatim from the spec source `index.bs`:**

```webidl
partial interface Document {
  [SecureContext, SameObject] readonly attribute ModelContext modelContext;
};

[Exposed=Window, SecureContext]
interface ModelContext : EventTarget {
  Promise<undefined> registerTool(ModelContextTool tool, optional ModelContextRegisterToolOptions options = {});
  undefined waitForToolsUntil(Promise<any> promise);
  Promise<sequence<Tool>> getTools(optional ModelContextGetToolOptions options = {});
  Promise<DOMString> executeTool(Tool tool, optional object inputObject, optional ModelContextExecuteToolOptions options = {});

  attribute EventHandler ontoolchange;
  attribute EventHandler ontoolactivated;
  attribute EventHandler ontoolcancel;
};

dictionary ModelContextTool {
  required DOMString name;
  USVString title;
  required DOMString description;
  object inputSchema;
  object outputSchema;
  required ToolExecuteCallback execute;
  ToolAnnotations annotations;
};

dictionary ToolAnnotations {
  boolean readOnlyHint = false;
  boolean untrustedContentHint = false;
  boolean consequentialHint = false;
  boolean debugging = false;
};

dictionary ToolExecuteCallbackOptions {
  required AbortSignal signal;
};

callback ToolExecuteCallback = Promise<any> (object inputObject, ToolExecuteCallbackOptions options);

dictionary ModelContextRegisterToolOptions {
  sequence<USVString> exposedTo = [];
  AbortSignal signal;
};

dictionary ModelContextGetToolOptions {
  sequence<USVString> fromOrigins;
};

dictionary ModelContextExecuteToolOptions {
  AbortSignal signal;
};

[Exposed=Window, SecureContext]
interface Tool {
  readonly attribute DOMString name;
  readonly attribute DOMString title;
  readonly attribute DOMString description;
  readonly attribute object? inputSchema;
  readonly attribute object? outputSchema;
  readonly attribute WindowProxy? source;
  readonly attribute USVString origin;
  readonly attribute object? annotations;
};
```
— [spec source index.bs](https://raw.githubusercontent.com/webmachinelearning/webmcp/main/index.bs); rendered at [spec](https://webmachinelearning.github.io/webmcp/). (Comments inside the IDL were trimmed; member lists are unchanged.)

- In the IDL, only `name`, `description` and `execute` are required; `inputSchema` is optional. Chrome's guide nevertheless says "Tool registration requires a name, description, and input schema". — [spec source](https://raw.githubusercontent.com/webmachinelearning/webmcp/main/index.bs); [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
- Tool name rule: length 1–128, only ASCII alphanumerics, `_`, `-` and `.`. — [spec source](https://raw.githubusercontent.com/webmachinelearning/webmcp/main/index.bs)
- `inputSchema` / `outputSchema` are plain JSON Schema objects. — [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
- `ToolActivatedEvent` and `ToolCancelEvent` both extend `Event` and carry a readonly `toolName`. — [spec source](https://raw.githubusercontent.com/webmachinelearning/webmcp/main/index.bs)

**Minimal working example (verbatim from Chrome docs, page last updated 2026-11-26; valid for Chrome 152+ because it uses `document.modelContext` and `await`s the Promise that `registerTool` returns since Chrome 151):**

```javascript
await document.modelContext.registerTool({
  name: 'toggle_layer',
  description: 'Control pizza layers (sauce, cheese). Use "add", "remove", or "toggle".',
  inputSchema: {
    type: 'object',
    properties: {
      layer: { type: 'string', enum: ['sauce-layer', 'cheese-layer'] },
      action: { type: 'string', enum: ['add', 'remove', 'toggle'] },
    },
    required: ['layer'],
  },
  execute: async ({ layer, action }) => {
    await toggleLayer(layer, action);
    return `Performed ${action || 'toggle'} on layer: ${layer}`;
  },
});
```
— [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

**Unregister (verbatim, Chrome docs; `AbortSignal` option exists since Chrome 148):**

```javascript
const addTodoTool = {
  name: "addTodo",
  description: "Add a new item to the to-do list",
  inputSchema: {
    type: "object",
    properties: { text: { type: "string" } },
  },
  execute: async ({ text }) => {
    // You should handle the persistence logic here (omitted for demo)
    return `Added to-do: ${text}`;
  },
  annotations: {
    readOnlyHint: false,
    untrustedContentHint: true
  },
};
const controller = new AbortController();
await document.modelContext.registerTool(addTodoTool, { signal: controller.signal });

// Unregister the tool later...
controller.abort();
```
— [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

- Since Chrome 153, unregistering a tool no longer cancels in-flight executions. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)

**`execute` signature and cancellation (verbatim, Chrome docs; second argument `{ signal }` since Chrome 153):**

```javascript
await document.modelContext.registerTool({
  name: 'fetch_tool',
  description: 'Fetch the text content of a URL and stream the response.',
  inputSchema: {
    type: 'object',
    properties: {
      url: { type: 'string', description: 'The URL to fetch' },
      priority: { type: 'string', enum: ['high', 'low', 'auto'] },
    },
    required: ['url'],
  },
  execute: async ({ url, priority }, { signal }) => {
    // Abort the fetch request when tool execution is aborted.
    const response = await fetch(url, { priority, signal });
    const stream = response.body.pipeThrough(new TextDecoderStream());
    for await (const chunk of stream) {
      document.querySelector('pre').textContent += chunk;
    }
    return 'Success';
  },
});
```
— [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

**Return format.**
- Spec: the callback returns `Promise<any>`; `executeTool()` resolves to a `DOMString` (the serialized result). — [spec source](https://raw.githubusercontent.com/webmachinelearning/webmcp/main/index.bs)
- Chrome's own examples return a plain string (`return 'Success'`), and with `outputSchema` "a JSON-serializable value matching `outputSchema`". — [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
- The MCP-style envelope `{ content: [{ type: "text", text }] }` is NOT required by the spec; it is what wrapper libraries (`use-webmcp-tool`, VueUse `useWebMCP`, MCP-B) normalize to. — [use-webmcp-tool README](https://www.npmjs.com/package/use-webmcp-tool); [VueUse useWebMCP](https://vueuse.org/core/usewebmcp)
- Chrome docs say `executeTool()` "returns the result of the tool execution, or null when a navigation is triggered". — [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
- Observed in the ChatGPT built-in browser (independent probe, 2026-08-27): JSON-compatible objects, arrays, primitives and `null` are preserved; `undefined` becomes `null`; `BigInt` and circular values are rejected. — [MCP-B Codex compatibility snapshot](https://docs.mcp-b.ai/reference/webmcp/codex-site-tools)

**Annotations (verbatim example, Chrome docs):**

```javascript
await document.modelContext.registerTool({
  name: 'book_flight',
  description: 'Book a flight for the user with confirmed flight details.',
  inputSchema: {
    type: 'object',
    properties: {
      flightId: { type: 'string', description: 'ID of the flight to book' },
      passengers: { type: 'number', description: 'Number of tickets to purchase' },
    },
    required: ['flightId', 'passengers'],
  },
  annotations: {
    readOnlyHint: false,
    consequentialHint: true,
    untrustedContentHint: false,
    debugging: false,
  },
  execute: async ({ flightId, passengers }) => {
    // Add your flight booking transaction logic here.
    return `Booked ${passengers} passenger(s) on flight ${flightId}.`;
  },
});
```
— [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

- `readOnlyHint`: tool only reads. `untrustedContentHint` (Chrome 149+): output contains untrusted data (UGC, external data). `consequentialHint` (Chrome 154+): significant or irreversible action; "allows agents and browsers to enforce mandatory user confirmation prompts". `debugging` (Chrome 156+): tool is for developer tooling, so end-user agents can filter it out. All default to `false`. — [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api); [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)

**User confirmation.** The current mechanism is `consequentialHint: true`; the agent or browser decides whether to prompt. The Chrome overview says sensitive actions such as purchases can prompt a user confirmation dialog. — [Chrome secure tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools); [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp)

**`outputSchema` (verbatim, Chrome 159+):**

```javascript
await document.modelContext.registerTool({
  name: "getWeather",
  description: "Returns the current weather for a city.",
  inputSchema: {
    type: "object",
    properties: { city: { type: "string" } },
    required: ["city"]
  },
  outputSchema: {
    type: "object",
    properties: {
      temperature: { type: "number" },
      conditions: { type: "string" }
    },
    required: ["temperature", "conditions"]
  },
  async execute({ city }) { /* ... */ }
});
```
— [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

- The spec does not yet define whether `executeTool()` fails on an `outputSchema` mismatch; agent harnesses are expected to validate. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)

**Discover and execute from page script (verbatim, Chrome docs; object input since Chrome 155):**

```javascript
const [tool] = await document.modelContext.getTools();
const result = await document.modelContext.executeTool(tool, { text: "Buy milk" });
console.log(result);

// 'Added to-do: Buy milk'
```
— [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api) (two adjacent snippets joined)

- `getTools()` returns an alphabetically ordered list, same-origin tools only by default; cross-origin tools need `fromOrigins` on the caller plus `exposedTo` on the registrant. — [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
- From Chrome 160, `getTools()` returns `Tool` interface instances (not `RegisteredTool` dictionaries), `window` is renamed `source`, empty `inputSchema`/`outputSchema`/`annotations` are `null`, `JSON.stringify(tool)` returns `"{}"`, spread copies nothing, and `structuredClone(tool)` throws. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)

**`toolchange` event (verbatim):**

```javascript
document.modelContext.addEventListener("toolchange", (event) => {
  // Tools have changed.
});
```
— [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

**`waitForToolsUntil` (Chrome 160+, i.e. Beta today; verbatim SPA route-swap example):**

```javascript
let controller;

function onRouteChange(route) {
  // Unregister the previous route's tools.
  controller?.abort();
  controller = new AbortController();

  const toolsUpdated = Promise.allSettled(route.tools.map(tool =>
    document.modelContext.registerTool(tool, { signal: controller.signal })
  ));
  document.modelContext.waitForToolsUntil?.(toolsUpdated);
}
```
— [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)

- Tools are considered ready when every promise passed has settled, or after a timeout (currently 10 seconds in Chrome). — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)

**Cross-origin iframes.** Gated by the `tools` Permissions Policy (default allowlist `'self'`): `<iframe src="https://example.com" allow="tools"></iframe>`, plus `exposedTo` at registration. — [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

**TypeScript types.** Chrome recommends the `webmcp-types` package (0.2.1): `npm install --save-dev webmcp-types`, then `"types": ["webmcp-types"]` in `tsconfig.json` or `/// <reference types="webmcp-types" />`. It requires TypeScript 5.0+ and infers `execute` input and return types from inline schemas. — [webmcp-types on npm](https://www.npmjs.com/package/webmcp-types); [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

**Deprecated / removed names — change log by Chrome milestone:**

| Chrome | Change |
|---|---|
| 147 | `provideContext()` and `clearContext()` removed |
| 148 | `unregisterTool()` removed, replaced by `AbortSignal` in `registerTool()`; `toolparamtitle` attribute removed |
| 149 | `untrustedContentHint` added; origin trial starts |
| 150 | `navigator.modelContext` deprecated in favour of `document.modelContext` |
| 151 | `registerTool()` returns a `Promise` |
| 152 | `navigator.modelContext` removed |
| 153 | `execute(inputObject, { signal })`; unregistering no longer cancels in-flight calls |
| 154 | `consequentialHint` added |
| 155 | `executeTool()` takes an object instead of a JSON string; `RegisteredTool.inputSchema` becomes an object |
| 156 | `ontoolactivated` / `ontoolcancel` moved from `window` to `document.modelContext`; `debugging` annotation added |
| 159 | `outputSchema` supported in `registerTool()` |
| 160 | `waitForToolsUntil()` added; `Tool` interface replaces `RegisteredTool`, `window` renamed `source` |

— [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)

### Inferences
- A snippet using `navigator.modelContext`, `provideContext`, `unregisterTool(name)`, or a synchronous (non-awaited) `registerTool` dates from before Chrome 152 and will throw or silently do nothing on current Chrome Stable (159).
- For a PoC targeting Chrome Stable 159, safe features are: `registerTool` (awaited), `AbortSignal` unregistration, `execute(input, { signal })`, all four annotations, `outputSchema`, `getTools`, object-input `executeTool`, `toolchange`. Guard `waitForToolsUntil` with `?.` and read `tool.source ?? tool.window` until Chrome 160 is Stable (Chrome's own sample comment gives January 5, 2027).
- Return plain strings or JSON-serializable objects from `execute`; let a wrapper add the MCP `content` envelope if you want one.

### Gaps
- `requestUserInteraction` / a `ModelContextClient` second argument: absent from the 8 December 2026 IDL and from all current Chrome docs. The Chrome updates page does not list its removal, so I could not establish from a primary source when (or whether) it shipped and was removed. Treat any snippet using `client.requestUserInteraction(...)` as obsolete.
- Whether Chrome itself shows a confirmation dialog for `consequentialHint` tools, and what it looks like, is not specified; the docs say agents and browsers "may" or "can" enforce it.
- IDL says `executeTool` resolves to `DOMString`, Chrome docs say it can return `null` on navigation. I did not test which holds.

---

## 2. What is the exact current declarative API?

### Takeaway
Chrome implements a declarative form API (`toolname`, `tooldescription`, `toolparamdescription`, `toolautosubmit`, `SubmitEvent.agentInvoked`, `SubmitEvent.respondWith()`, `:tool-form-active`, `:tool-submit-active`), but it is NOT part of the Community Group spec yet: the spec repo calls it "Future Exploration". Treat it as Chrome-only and more likely to change than the imperative API.

### Cited Findings
- The spec README states the declarative API "is being explored separately" and "is not part of the specification at this time"; the current `index.bs` contains no declarative attributes. — [webmachinelearning/webmcp README](https://github.com/webmachinelearning/webmcp)
- Attributes on `<form>`: `toolname`, `tooldescription`; removing either unregisters the tool. On fields: `toolparamdescription` (fallback: associated `<label>` text, then `aria-description`). `toolautosubmit` on the form lets the agent's invocation submit it; without it the user must click Submit. — [Chrome Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api) (last updated 2026-09-25)
- `toolparamtitle` was removed in Chrome 148. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)
- MCP-B's React typings also declare a `tooltitle` attribute; it does not appear in Chrome's declarative doc. — [@mcp-b/react-webmcp reference](https://docs.mcp-b.ai/packages/react-webmcp/reference)

**Minimal form (verbatim, Chrome docs):**

```html
<form toolname="supportRequestTool"
  tooldescription="Submit a request for support."
  action="/submit">

  <label for="firstName">First Name</label>
  <input type=text name=firstName>

  <label for="lastName">Last Name</label>
  <input type=text name=lastName>

  <select name="select" required
    toolparamdescription="Determines what team this request is routed to.">
    <option value="Customer happiness team">Return my purchase.</option>
    <option value="Distribution team">Check where my package is.</option>
    <option value="Website support team">Get help on the website.</option>
  </select>

  <button type=submit>Submit</button>
</form>
```
— [Chrome Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api)

- Schema synthesis: each named field becomes a `string` property; a `<select>` becomes `anyOf` entries (`const` = option value, `title` = option text) plus an `enum`; `required` fields go in the `required` array. — [Chrome Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api)

**Auto-submit and returning a result to the agent (verbatim, Chrome docs):**

```html
<form toolautosubmit toolname="search_tool"
  tooldescription="Search the web" action="/search">
  <input type=text name=query>
</form>
<script>
  document.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!myFormIsValid()) {
      if (e.agentInvoked) { e.respondWith(myFormValidationErrorPromise) };
      return;
    }
    if (e.agentInvoked) { e.respondWith(Promise.resolve("Search is done!")); }
  });
</script>
```
— [Chrome Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api)

- `SubmitEvent.agentInvoked` is `true` when an agent triggered the submit. `respondWith(Promise<any>)` requires `preventDefault()` first; the resolved value is serialized and returned as the tool output. — [Chrome Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api)

**Events (verbatim; target is `document.modelContext` from Chrome 156, previously `window`):**

```javascript
document.modelContext.addEventListener('toolactivated', ({ toolName }) => {
  console.log(`the tool "${toolName}" execution was activated.`);
  // TODO: Update UI or validate form if needed.
});

document.modelContext.addEventListener('toolcancel', ({ toolName }) => {
  console.log(`the tool "${toolName}" execution was cancelled.`);
  // TODO: Let the user know. Update UI.
});
```
— [Chrome Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api)

- `toolactivated` fires once form fields are pre-filled; `toolcancel` fires when the user cancels or `reset()` is called. Both are non-cancelable. `window.ontoolactivated` / `window.ontoolcancel` are not supported from Chrome 156. — [Chrome Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api)

**CSS pseudo-classes (verbatim, Chrome default styles):**

```css
/* Chrome default declarative form styles. */
form:tool-form-active {
  outline: light-dark(blue, cyan) dashed 1px;
  outline-offset: -1px;
}

input:tool-submit-active {
  outline: light-dark(red, pink) dashed 1px;
  outline-offset: -1px;
}
```
— [Chrome Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api)

**React/JSX gotcha.** Write `toolautosubmit=""`, not the bare boolean shorthand: React drops an unknown attribute whose value is `true`, so `<form toolautosubmit>` does not reach the DOM. — [@mcp-b/react-webmcp reference](https://docs.mcp-b.ai/packages/react-webmcp/reference)

- Polyfill coverage: `@w3c/webmcp-polyfill` 0.2.1 does not implement declarative forms. Options are the deprecated `@mcp-b/webmcp-polyfill` / `@mcp-b/global`, or GoogleChromeLabs' `demos/shared/webmcp-declarative.js`. — [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill); [MCP-B choose a runtime](https://docs.mcp-b.ai/how-to/choose-runtime); [GoogleChromeLabs/webmcp-tools](https://github.com/GoogleChromeLabs/webmcp-tools)
- Agent support for declarative tools conflicts between sources: OpenAI's site-tools doc says tools can be registered "by adding WebMCP attributes to an HTML form" and that iframes are discovered; an independent MCP-B probe dated 2026-08-27 found Codex "did not discover tools declared through form attributes" and that iframe tools were unsupported. — [OpenAI site tools](https://learn.chatgpt.com/docs/webmcp); contradicted by [MCP-B Codex compatibility snapshot](https://docs.mcp-b.ai/reference/webmcp/codex-site-tools)

### Inferences
- The OpenAI/MCP-B conflict is probably a matter of date (the probe is three months old and the OpenAI page is undated), but that is not confirmed. For a PoC, do not rely on declarative tools being visible outside Chrome.
- Declarative is the cheapest first step on an existing server-rendered form (two attributes), but for a React/Next.js app the imperative API through a hook fits the component lifecycle better.

### Gaps
- No normative spec text exists for the declarative API; the only authoritative description is Chrome's doc and the repo's `declarative-api-explainer.md`, which I did not read in full.
- I did not verify how non-string inputs (checkbox, number, date) map into the synthesized schema; Chrome's doc only shows text inputs and `<select>`.

---

## 3. How do you enable and test it today?

### Takeaway
On Chrome Stable 159 you enable WebMCP locally with `chrome://flags/#enable-webmcp-testing`, or for real users through the Chrome origin trial (Chrome 149 onward, extended to 162). Inspect and run tools from the DevTools Application > WebMCP pane; drive them with an LLM through the Model Context Tool Inspector extension, the GoogleChromeLabs example agent extension, or Chrome DevTools MCP.

### Cited Findings

**Enabling**
- Local development: open `chrome://flags/#enable-webmcp-testing`, set to Enabled, relaunch. — [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp) (last updated 2026-10-07)
- Origin trial: join "from Chrome 149"; registration at the Chrome origin trials console (trial id 4163014905550602241). Announcement blog published 2026-06-09. — [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp); [Chrome blog: WebMCP origin trial](https://developer.chrome.com/blog/ai-webmcp-origin-trial)
- Trial window: originally approved M149–M156; Chrome Status records an extension created 2026-09-28 with last desktop milestone 162, reason: "OT feedback has suggested improvements to the API, which we are implementing". Chrome Status feature state is still "Proposed", so it has not shipped by default. — [Chrome Status feature 5117755740913664](https://chromestatus.com/feature/5117755740913664); [Intent to Experiment thread](https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8/m/OJxuQRP3AAAJ)
- Edge: the spec repo's implementation-status page says an origin trial "is live in Edge 150" and defers to Chrome for platform support. — [implementation-status.md](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md); [Edge origin trial page](https://developer.microsoft.com/en-us/microsoft-edge/origin-trials/trials/0b76fe60-b266-458e-a285-04e375c0c31a)
- Other implementations per the spec repo: ChatGPT Desktop supports WebMCP; Brave Leo support lands in Brave 1.102.2 (expected January 5, 2027); Firefox and Safari have only standards-position issues; Meta Ray-Ban Display "coming soon". — [implementation-status.md](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md)

**DevTools**
- Application panel > WebMCP pane: "Available Tools" (live list with per-tool invocation counter) and "Invoked Tools" (chronological log with Status, Input, Output). Filter by name, status, and Declarative vs Imperative. — [DevTools WebMCP pane](https://developer.chrome.com/docs/devtools/application/webmcp)
- Manual test: click a tool in Available Tools (or the Play icon on a logged call), fill in parameters, click "Run tool". Schema violations show in the output pane. — [DevTools WebMCP pane](https://developer.chrome.com/docs/devtools/application/webmcp)
- A WebMCP Chrome DevTools Protocol domain was proposed alongside the trial to list tools, invoke them and log agent calls. — [Intent to Experiment thread](https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8/m/OJxuQRP3AAAJ)
- Lighthouse has agentic-browsing audits for registered WebMCP tools and schema validity. — [MCP-B resources and status](https://docs.mcp-b.ai/explanation/design/spec-status-and-limitations) (links to [Lighthouse audit](https://developer.chrome.com/docs/lighthouse/agentic-browsing/registered-webmcp-tools))
- Puppeteer has an experimental WebMCP guide. — [MCP-B resources and status](https://docs.mcp-b.ai/explanation/design/spec-status-and-limitations) (links to [pptr.dev/guides/webmcp](https://pptr.dev/guides/webmcp))

**Extensions**
- Model Context Tool Inspector (Chrome Web Store id `gbpdfapgefenggkahomfgkhfehlcenpd`; source `beaufortfrancois/model-context-tool-inspector`): inspect exposed tools, view input schema, and test with a model. Needs a Gemini API key entered in the extension; prompts go to `gemini-3.6-flash` by default. — [Chrome Web Store listing](https://chromewebstore.google.com/detail/webmcp-model-context-tool/gbpdfapgefenggkahomfgkhfehlcenpd); [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp); [GoogleChromeLabs/webmcp-tools](https://github.com/GoogleChromeLabs/webmcp-tools)
- Example Agentic Chrome Extension (`GoogleChromeLabs/webmcp-extension`): side-panel agent that reads `document.modelContext.getTools()`, listens for `ontoolchange`, and calls tools. Backends: a local Node server (Google, OpenAI, Anthropic or Ollama via the AI SDK; keys stay on the server) or the on-device Prompt API, which needs `chrome://flags/#prompt-api-tool-use`. It asks permission before tools without `readOnlyHint`. Not an officially supported Google product. — [webmcp-extension README](https://github.com/GoogleChromeLabs/webmcp-extension)
- MCP-B docs name a "Rook" extension as an agent that can call tools. — [MCP-B docs home](https://docs.mcp-b.ai/)

**Which agents can call tools**
- Chrome extensions, through content scripts. — [Chrome secure tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools)
- Chrome's overview states the testing extensions "are separate from Gemini in Chrome"; the page does not say that Gemini in Chrome calls WebMCP tools. — [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp)
- ChatGPT desktop app built-in browser: ChatGPT Work and Codex discover and use "site tools" (OpenAI's name for WebMCP); each invocation gets a safety review; users can disable "Enable site tools". — [OpenAI site tools](https://learn.chatgpt.com/docs/webmcp)
- Coding agents through Chrome DevTools MCP (`list_webmcp_tools`, `execute_webmcp_tool`). — [DevTools WebMCP pane](https://developer.chrome.com/docs/devtools/application/webmcp)
- Page script itself, via `getTools()` / `executeTool()` (see the Page Agent demo). — [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
- Evals: `webmcp-evals` CLI in `GoogleChromeLabs/webmcp-tools`, plus Chrome's eval guidance page. — [GoogleChromeLabs/webmcp-tools](https://github.com/GoogleChromeLabs/webmcp-tools); [Chrome WebMCP evals](https://developer.chrome.com/docs/ai/webmcp/evals)

### Inferences
- Fastest no-LLM verification loop: enable the flag, load the page on `http://localhost`, open DevTools > Application > WebMCP, click the tool, "Run tool". No API key or extension needed.
- Since `executeTool`/`getTools` are page-callable, a Playwright or Puppeteer test can assert tool behaviour with `page.evaluate` in a Chrome launched with the feature enabled; I did not find the exact command-line switch name for this.

### Gaps
- Microsoft Edge developer documentation for WebMCP: I found no Microsoft Learn page (three plausible URLs returned 404). The only Microsoft primary source located is the origin-trial registration page. A search summary reported that page showing an expiry of November 17, 2026, which I did not verify directly; if accurate, the Edge trial may have lapsed or been renewed. Edge flag name, Edge DevTools support and whether Copilot in Edge calls tools are all unconfirmed.
- No primary source states that Gemini in Chrome (the built-in agent) consumes WebMCP tools for ordinary users today.
- Whether the Chrome origin trial supports third-party tokens, and the exact `--enable-features` switch name, were not found.
- OpenAI's page does not describe a local testing workflow or say whether `http://localhost` works; the MCP-B probe did succeed on `http://127.0.0.1`.

---

## 4. What polyfills and libraries exist and how are they used?

### Takeaway
The ecosystem reorganised in 2026: the standard API now has official packages (`webmcp-types`, `@w3c/webmcp-polyfill`, Chrome's `use-webmcp-tool` React hook), and MCP-B has repositioned itself as the layer that bridges page tools to MCP clients. For a React/Next.js PoC, use `use-webmcp-tool` (or MCP-B's `usewebmcp`) on top of native Chrome or the W3C polyfill, and add `@mcp-b/webmcp-local-relay` or Chrome DevTools MCP only if Claude Code or Claude Desktop must call the tools.

### Cited Findings

**Package map (versions are npm `latest` on 2026-12-09)**

| Package | Version | Role |
|---|---|---|
| `webmcp-types` | 0.2.1 | Official TypeScript declarations for the spec |
| `@w3c/webmcp-polyfill` | 0.2.1 | Official polyfill for `document.modelContext` (no declarative forms) |
| `use-webmcp-tool` | 0.4.0 | React hook maintained by Chrome (`GoogleChromeLabs/use-webmcp-tool`) |
| `usewebmcp` | 7.0.0 | MCP-B React hook over an existing `document.modelContext` |
| `@mcp-b/react-webmcp` | 7.0.0 | MCP-B full React layer (Zod/Standard Schema, prompts, resources, client hooks) |
| `@mcp-b/global` | 7.0.0 | MCP-B runtime: polyfill + `BrowserMcpServer` + transports |
| `@mcp-b/transports` | 7.0.0 | Tab, iframe and extension MCP transports |
| `@mcp-b/webmcp-local-relay` | 7.0.0 | Local relay: browser tab tools to stdio MCP clients |
| `@mcp-b/webmcp-polyfill` | 7.0.0 | Deprecated pass-through over the W3C polyfill, keeps temporary declarative tools |
| `@mcp-b/webmcp-types` | n/a | Deprecated, forwards `webmcp-types` |
| `chrome-devtools-mcp` | 1.15.0 | Official Chrome DevTools MCP server with experimental WebMCP tools |
| `@vueuse/core` | 15.1.0 | Contains `useWebMCP` composable for Vue |

— [npm registry](https://registry.npmjs.org/); [MCP-B package index](https://docs.mcp-b.ai/packages/index); [MCP-B choose a runtime](https://docs.mcp-b.ai/how-to/choose-runtime)

**`@w3c/webmcp-polyfill` 0.2.1 (verbatim from README)** — `npm install @w3c/webmcp-polyfill`

```ts
if (isSecureContext && !("modelContext" in document)) {
  await import("@w3c/webmcp-polyfill/auto");
}

const context = document.modelContext;
if (!context) {
  throw new Error("WebMCP requires a secure browser context");
}

const registration = new AbortController();
await context.registerTool(
  {
    name: "page-title",
    description: "Get the title of this page",
    execute() {
      return { title: document.title };
    },
  },
  { signal: registration.signal },
);

const tools = await context.getTools();
const pageTitleTool = tools.find((tool) => tool.name === "page-title");
if (!pageTitleTool) {
  throw new Error("The page-title tool is unavailable");
}

const result = await context.executeTool(pageTitleTool);
console.log(result);

// Remove the tool when it is no longer needed.
registration.abort();
```
— [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill)

- Next.js (15.3+): put `import "@w3c/webmcp-polyfill/auto";` in `instrumentation-client.ts` beside `app` (or `src/instrumentation-client.ts`). A Server Component import alone will not install it in the browser. Both entry points are SSR-safe. Register in effects or event handlers of Client Components, pass an `AbortSignal`, abort in cleanup. — [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill)
- The polyfill never replaces a native `document.modelContext`. It targets `webmcp-types` 0.2.1, covers registration, `waitForToolsUntil()`, discovery, execution, cancellation and the three events, but not declarative forms. It cannot talk to a real browser agent: "Talking to an actual browser agent needs support from the browser itself". A failed execution rejects with the draft's `DOMException` name (e.g. `NotFoundError`, `OperationError`) rather than the callback's own error. — [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill)

**`use-webmcp-tool` 0.4.0 — React hook maintained by Chrome (verbatim from README)** — `npm install use-webmcp-tool` (React 18+, ESM, types included, no runtime deps)

```jsx
import { useWebMCP } from "use-webmcp-tool";

function TodoTools({ addTodo }) {
  const { supported, registered } = useWebMCP({
    name: "add-todo",
    description: "Add a new item to the user's active todo list",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "The text content of the todo item" },
      },
      required: ["text"],
    },
    async execute({ text }) {
      addTodo(text);
      return `Added todo item: "${text}" successfully.`;
    },
  });

  if (!supported) return null;
  return <p>{registered ? "🤖 Agent tools ready" : "…"}</p>;
}
```
— [use-webmcp-tool on npm](https://www.npmjs.com/package/use-webmcp-tool)

- Options: `name`, `description`, `inputSchema`, `outputSchema`, `annotations`, `execute(args, { signal })`, `enabled = true`, `formatOutput`, `onError`. Returns `{ supported, registered, error }`. Registers on mount, unregisters on unmount, feature-detects and is a no-op where the API is absent. Normalizes results: string becomes `{ content: [{ type: "text", text }] }`; thrown values become `{ ..., isError: true }`; objects are JSON-serialized into a text block. — [use-webmcp-tool on npm](https://www.npmjs.com/package/use-webmcp-tool)

**`usewebmcp` 7.0.0 — MCP-B core React hook (verbatim from reference)** — `pnpm add usewebmcp react` (React 18 and 19)

```tsx
'use client';

import { useState } from 'react';
import { useWebMCP } from 'usewebmcp';

export function Counter() {
  const [count, setCount] = useState(0);

  useWebMCP({
    name: 'get_count',
    description: 'Get the current counter value',
    annotations: { readOnlyHint: true },
    execute: () => ({ count }),
  });

  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      Count: {count}
    </button>
  );
}
```
— [usewebmcp reference](https://docs.mcp-b.ai/packages/usewebmcp/reference)

- Signature `useWebMCP(config, deps?)`; returns `state`, `execute`, `reset`, `isSupported`, `registrationError`. Config adds `title`, `enabled`, `exposedTo`. It does not install a runtime, does not fall back to `navigator.modelContext`, and reads `document.modelContext` at registration time, so the runtime must be installed before tools mount. It rejects Zod/Standard Schema inputs (use `@mcp-b/react-webmcp` for those). — [usewebmcp reference](https://docs.mcp-b.ai/packages/usewebmcp/reference)

**`@mcp-b/react-webmcp` 7.0.0 (verbatim from reference)** — `pnpm add @mcp-b/global @mcp-b/react-webmcp zod@^4.2`

```tsx
'use client';

import '@mcp-b/global';
import { useWebMCP } from '@mcp-b/react-webmcp';
import { z } from 'zod';

export function CalculatorTool() {
  const tool = useWebMCP({
    name: 'add_numbers',
    description: 'Add two numbers',
    inputSchema: z.object({ left: z.number(), right: z.number() }),
    outputSchema: {
      type: 'object',
      properties: { total: { type: 'number' } },
      required: ['total'],
    },
    annotations: { readOnlyHint: true, idempotentHint: true },
    execute: ({ left, right }) => ({ total: left + right }),
  });

  return <output>Last total: {tool.state.lastResult?.total ?? 'Not called yet'}</output>;
}
```
— [@mcp-b/react-webmcp reference](https://docs.mcp-b.ai/packages/react-webmcp/reference)

- Adds Standard Schema (Zod) conversion and runtime validation, MCP annotations (`idempotentHint`, `destructiveHint`, `openWorldHint` are MCP-B/MCP hints, not WebMCP spec annotations), `formatOutput` / `formatError`, `useWebMCPContext(name, description, getValue, options?)` for read-only context tools, and prompt/resource/client hooks that need `@mcp-b/global`. Client hooks need `pnpm add @mcp-b/transports @modelcontextprotocol/client`. — [@mcp-b/react-webmcp reference](https://docs.mcp-b.ai/packages/react-webmcp/reference)

**`@mcp-b/global` 7.0.0 (verbatim from reference)** — `npm install @mcp-b/global`

```ts
import '@mcp-b/global';

if (!document.modelContext) throw new Error('WebMCP is unavailable');

await document.modelContext.registerTool({
  name: 'get_page_title',
  description: 'Get the current page title',
  inputSchema: { type: 'object', properties: {} },
  async execute() {
    return {
      content: [{ type: 'text', text: document.title }],
    };
  },
});
```
— [@mcp-b/global reference](https://docs.mcp-b.ai/packages/global/reference)

- Importing it auto-initializes: it wraps the current context in a `BrowserMcpServer`, REPLACES `document.modelContext` with that server, and starts a tab transport (main window) or iframe transport. It adds MCP-B-only members `listTools()`, `registerResource()`, `registerPrompt()`, `mcpServer`. Configure through `window.__webModelContextOptions` before import; `allowedOrigins` defaults to `['*']`. `initializeWebModelContext()` / `cleanupWebModelContext()` are the manual controls. — [@mcp-b/global reference](https://docs.mcp-b.ai/packages/global/reference)
- `@mcp-b/transports` provides tab, iframe and extension transport classes for moving MCP messages across browser boundaries. — [MCP-B package index](https://docs.mcp-b.ai/packages/index)

**Other frameworks**
- Angular (experimental, v22 docs): `provideExperimentalWebMcpTools([...])` and `declareExperimentalWebMcpTool` from `@angular/core`; `provideExperimentalWebMcpForms()` and the `experimentalWebMcpTool: { name, description }` option on `form(...)` from `@angular/forms/signals`; `withAutoCleanupInjectors` from `@angular/router` for route-scoped tools. — [Angular WebMCP guide](https://angular.dev/ai/webmcp)
- Vue: `useWebMCP` from `@vueuse/core`, returns `{ isSupported, isRegistered, error }`, unregisters when the scope is disposed, accepts refs/getters for reactive and conditional registration. — [VueUse useWebMCP](https://vueuse.org/core/usewebmcp)
- Next.js: no dedicated Next.js package was found; the documented integration is the polyfill's `instrumentation-client.ts` recipe plus a React hook in Client Components. — [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill)

**Reaching page tools from Claude Code / Claude Desktop**

Option A — official Chrome DevTools MCP (`chrome-devtools-mcp` 1.15.0). WebMCP tools `list_webmcp_tools` and `execute_webmcp_tool` are off by default; enable with (verbatim):

```json
"args": ["chrome-devtools-mcp@latest", "--categoryExperimentalWebmcp"]
```
— [DevTools WebMCP pane](https://developer.chrome.com/docs/devtools/application/webmcp)

- `list_webmcp_tools` takes `pageId`; `execute_webmcp_tool` takes `pageId`, `toolName`, and optional `input` as a JSON-stringified string. Tools registered with `debugging: true` are excluded and surfaced through `list_3p_developer_tools` / `execute_3p_developer_tool` (flag `--categoryExperimentalThirdParty`). — [chrome-devtools-mcp tool reference](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md#webmcp)

Option B — `@mcp-b/webmcp-local-relay` 7.0.0 (Node >= 22). MCP client config (verbatim):

```json
{
  "mcpServers": {
    "webmcp-local-relay": {
      "command": "npx",
      "args": ["-y", "@mcp-b/webmcp-local-relay@latest"]
    }
  }
}
```
and one script tag in the page (verbatim from the reference, which still pins major 6):

```html
<script src="https://cdn.jsdelivr.net/npm/@mcp-b/webmcp-local-relay@6/dist/browser/embed.js"></script>
```
— [@mcp-b/webmcp-local-relay reference](https://docs.mcp-b.ai/packages/webmcp-local-relay/reference)

- How it works: the embed injects a hidden iframe that reads the host page's `document.modelContext` (native Chrome, W3C polyfill or `@mcp-b/global` all work), then opens a WebSocket to the relay on `127.0.0.1:9333` (scans 9333–9348); the relay exposes the tools over stdio. Static tools: `webmcp_list_sources`, `webmcp_list_tools`, `webmcp_call_tool`, `webmcp_open_page`; page tools also appear as first-class MCP tools with names sanitized to `[a-zA-Z0-9_]`. A `.mcpb` bundle for Claude Desktop is on the repo's GitHub Releases. — [@mcp-b/webmcp-local-relay reference](https://docs.mcp-b.ai/packages/webmcp-local-relay/reference)
- Relay security: binds to loopback; default allows any page origin to connect, restrict with `--widget-origin https://myapp.com`; Chrome may require Local Network Access permission before a public site opens the loopback WebSocket; `file:` pages do not work (opaque origin), use `http://localhost`. — [@mcp-b/webmcp-local-relay reference](https://docs.mcp-b.ai/packages/webmcp-local-relay/reference)

Option C — MCP-B browser extension path (`@mcp-b/webmcp-extension` MV3 template, "Rook" extension). — [MCP-B package index](https://docs.mcp-b.ai/packages/index); [MCP-B docs home](https://docs.mcp-b.ai/)

### Inferences
- Version mismatch to flag: MCP-B docs still show CDN URLs pinned to `@6` while npm `latest` is 7.0.0 (published six days before this research). The relay reference says "the embed and the page runtime must share a major version", so with 7.0.0 packages the embed URL should presumably be `@7`; verify against the 7.0.0 changelog before copying.
- Two different React hooks share the export name `useWebMCP`: `use-webmcp-tool` (Chrome-maintained, returns `{ supported, registered, error }`) and `usewebmcp` / `@mcp-b/react-webmcp` (MCP-B, returns `{ state, execute, reset, isSupported, registrationError }`). They are not interchangeable; pick one per project.
- `@mcp-b/chrome-devtools-mcp` (3.0.0, last published 2026-05-29) looks superseded by the WebMCP category in the official `chrome-devtools-mcp`; MCP-B's own docs now link to the official one.
- For Claude Code specifically, Option A is the lowest-friction route (no page changes, works with native Chrome WebMCP); Option B is the choice when the tools must be reachable from the user's ordinary browser tab or from Claude Desktop without a debugging connection. Where to place the JSON (e.g. a project `.mcp.json` for Claude Code) was not covered by the sources read here.

### Gaps
- MCP-B 7.0.0 release notes/breaking changes were not read; examples above come from the live docs site, which may lag the 7.0.0 packages.
- `@mcp-b/transports` usage example (e.g. `TabClientTransport`) was downloaded but not reviewed in detail; no verified snippet is included.
- I did not confirm whether Chrome DevTools MCP needs Chrome launched with the WebMCP flag enabled for `list_webmcp_tools` to return results.
- The exact Angular minimum version and a verbatim Angular snippet were not captured.

---

## 5. Official demos, sample repos and recommended tool-design practices

### Takeaway
`GoogleChromeLabs/webmcp-tools` is the canonical demo and tooling repo (about 20 demos covering imperative, declarative, React and Angular). Chrome's guidance centres on: one function per tool, static registration by default with state-dependent tools where needed, precise verb-based names, strict validation in code with loose schemas, resolving only after the UI reflects the change, and annotating every tool honestly.

### Cited Findings

**Demos and repos**
- `GoogleChromeLabs/webmcp-tools` demos include: WebMCP zaMaker (`demos/pizza-maker`, imperative), Travel demo (`demos/react-flightsearch`, React, imperative), Le Petit Bistro (`demos/french-bistro`, declarative), Mystery Doors (`demos/doors`, both, multi-page), CineFlow (`demos/ticket-booking`), Order Tracking (`demos/order-tracking`, declarative), L'Atelier Hotel Chain (`demos/hotel-chain`, both), WebMCP Sports (`demos/sport-shop-angular`, Angular), Page Agent (`demos/page-agent`, a Gemini-powered in-page consumer), an explainer mini-site (`demos/explainer`), and more. — [GoogleChromeLabs/webmcp-tools](https://github.com/GoogleChromeLabs/webmcp-tools)
- Same repo ships utilities: WebMCP Evals CLI (`webmcp-evals/`), WebMCP Skills (`webmcp-skills/`, agent skills for designing and auditing tools), a declarative polyfill (`demos/shared/webmcp-declarative.js`), and WebMCP Studio. — [GoogleChromeLabs/webmcp-tools](https://github.com/GoogleChromeLabs/webmcp-tools); [MCP-B resources and status](https://docs.mcp-b.ai/explanation/design/spec-status-and-limitations)
- Other primary repos: `webmachinelearning/webmcp` (spec, explainer, `implementation-status.md`), `webmachinelearning/webmcp-types`, `w3c-oss/webmcp-polyfill`, `GoogleChromeLabs/webmcp-extension`, `GoogleChromeLabs/use-webmcp-tool`, `WebMCP-org/npm-packages` (MCP-B), `webmachinelearning/awesome-webmcp`. — [MCP-B docs index (llms.txt)](https://docs.mcp-b.ai/llms.txt); [implementation-status.md](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md)
- Conformance: Web Platform Tests exist under `webmcp`. — [wpt.fyi webmcp results](https://wpt.fyi/results/webmcp)

**Best practices (Chrome, page last updated 2026-10-30)**
- Granularity: "Each tool should consist of a single function"; avoid overlapping tools. — [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)
- Registration: static registration should be the default for most applications; register state-dependent tools when they are useful in a page state and unregister them when no longer usable. Register a batch all at once and roll back the whole batch on failure, so the page exposes the complete tool surface or none of it. — [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)
- Architecture: share one application service between UI, WebMCP tools and tests for validation, permissions and side effects; resolve a tool as successful only when the UI/application state reflects the change; define explicit commit points after which cancellation can no longer stop a change. — [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)
- Naming: use precise verbs that distinguish execution from initiation, e.g. `create-event` (creates immediately) versus `start-event-creation-process` (takes the user to a form). — [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)
- Descriptions: say what the tool does and when to use it, in positive language; describe the goal rather than a rigid step sequence. — [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)
- Schema: accept raw user input (do not make the model do maths or string transforms); declare specific types (string, number, enum); prefer descriptive values such as `shipping="Express"` over opaque IDs such as `shipping_id=1`. — [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)
- Error handling: "Validate strictly in code, loosely in schema" — schema constraints are not guaranteed to be enforced, so return descriptive errors that let the model retry; on rate limits return a meaningful error or tell the user to finish manually; reject calls against stale state by binding to a resource identity, state version or plan hash. — [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)
- Independent confirmation that schemas are not enforced: in Codex probes, missing required values, wrong types and extra properties all reached the handler. — [MCP-B Codex compatibility snapshot](https://docs.mcp-b.ai/reference/webmcp/codex-site-tools)
- `outputSchema`: keep `description` about intent, put exact property names in `outputSchema`; add it to multi-field read/search tools and tools returning IDs for chaining, omit it on narrow reads, mutations and navigation tools to save prompt tokens. — [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
- Character budgets: 500 characters per tool description, 150 per parameter description, 30 per tool name and parameter name, 1.5K per individual tool output. — [Chrome secure tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools)
- Security: set `untrustedContentHint` on tools returning UGC or external data, `consequentialHint` on high-stakes actions, `readOnlyHint` on non-mutating tools; only use `exposedTo` for origins you trust. — [Chrome secure tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools)
- Design process: define the user goal, define the initial state, then role-play the user/agent conversation turn by turn to find which tools are needed. — [Chrome build tools guide](https://developer.chrome.com/docs/ai/webmcp/build-tools)
- Testing: evaluation-driven development with code-based checks and LLM-as-judge; do not add narrow rules that patch one model's behaviour. — [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)

**Feature detection (verbatim patterns)**
- Current: `if (isSecureContext && !("modelContext" in document)) { ... }` — [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill)
- Transitional (only needed for Chrome < 152): `const modelContext = document.modelContext || navigator.modelContext;` — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)
- OpenAI's example uses optional chaining: `document.modelContext?.registerTool`. — [OpenAI site tools](https://learn.chatgpt.com/docs/webmcp)

### Inferences
- There is tension between "static by default" and the React hook pattern (tools tied to mounted components). The reconciliation is: register app-wide tools once near the root, and use component-scoped hooks (`enabled` flag) only for tools that genuinely depend on what is on screen.
- Chrome's 30-character name budget is far below the spec's 128-character limit; design to the smaller number.
- Chrome's doc examples mix `snake_case` (`toggle_layer`), `camelCase` (`getWeather`) and `kebab-case` (`create-event`); no single casing convention is mandated. Using `snake_case` avoids renaming by the MCP-B relay, which sanitizes names to `[a-zA-Z0-9_]`.

### Gaps
- No Microsoft-authored best-practice guidance was found.
- I did not read the spec's own security/privacy considerations section in detail, nor the `use-cases` and `evals` Chrome pages.

---

## 6. Known gotchas and limitations for a PoC

### Takeaway
The main risks are API churn (twelve breaking or additive changes across Chrome 147–160), the split between spec, Chrome and polyfill behaviour, and the fact that a polyfill gives you the API but no agent. Tools exist only while the page is open in a secure context, and no input validation is done for you.

### Cited Findings
- Secure context only: `document.modelContext` is `[SecureContext]`; serve over HTTPS or from localhost. — [spec source](https://raw.githubusercontent.com/webmachinelearning/webmcp/main/index.bs); [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill)
- Page must be open: tools belong to the page that provides them; closing or navigating away makes them unavailable. Clients must visit a site to learn whether it has tools (no discovery mechanism). — [OpenAI site tools](https://learn.chatgpt.com/docs/webmcp); [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp)
- Headless: "this API is primarily designed for local browser workflows with a human in the loop". — [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp)
- Not a standard: Draft Community Group Report, not on the W3C Standards Track; Chrome Status "Proposed"; Chrome docs say the APIs "may change". — [spec](https://webmachinelearning.github.io/webmcp/); [Chrome Status](https://chromestatus.com/feature/5117755740913664)
- Churn: see the milestone table in section 1; Chrome publishes compatibility shims for each change. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)
- `registerTool` is async and can reject (e.g. duplicate name, or `NotAllowedError` from the `tools` Permissions Policy); always `await` inside `try/catch`. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates); [use-webmcp-tool on npm](https://www.npmjs.com/package/use-webmcp-tool); [usewebmcp reference](https://docs.mcp-b.ai/packages/usewebmcp/reference)
- No schema enforcement: the draft's execution algorithm does not validate calls against `inputSchema`; validate and authorize in `execute`. — [MCP-B Codex compatibility snapshot](https://docs.mcp-b.ai/reference/webmcp/codex-site-tools); [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill)
- Async tool registration race: on a fresh page load agents cannot tell whether the page will call `waitForToolsUntil()`; the cutoff (end of `<head>` parsing vs `DOMContentLoaded`) is still undecided (issue #328). Late-registered tools (after hydration or data fetch) may be missed by an agent that reads tools early. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)
- Chrome 160 `Tool` objects are not serializable: do not `JSON.stringify(tool)`, spread, or `structuredClone` them. — [Chrome WebMCP API updates](https://developer.chrome.com/docs/ai/webmcp/updates)
- Polyfill vs native: the W3C polyfill does not replace native, has no declarative support, cannot reach a browser agent, and "Native contexts do not join the polyfill's channels" (cross-frame discovery differs). `@mcp-b/global` goes further and replaces `document.modelContext` with its own server object. — [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill); [@mcp-b/global reference](https://docs.mcp-b.ai/packages/global/reference)
- Next.js/SSR: polyfill import must be in `instrumentation-client.ts` (Next.js 15.3+), not a Server Component; hooks must run in Client Components (`'use client'`). — [@w3c/webmcp-polyfill on npm](https://www.npmjs.com/package/@w3c/webmcp-polyfill); [usewebmcp reference](https://docs.mcp-b.ai/packages/usewebmcp/reference)
- React: `toolautosubmit` must be written `toolautosubmit=""` in JSX. — [@mcp-b/react-webmcp reference](https://docs.mcp-b.ai/packages/react-webmcp/reference)
- Agent differences: an independent probe found the ChatGPT built-in browser discovered a tool registered under `Permissions-Policy: tools=()`, i.e. policy handling differed from the draft at that date. — [MCP-B Codex compatibility snapshot](https://docs.mcp-b.ai/reference/webmcp/codex-site-tools)
- Prompt injection: tool definitions and results are treated as untrusted by agents; the Intent to Experiment flags prompt injection as a concern. — [OpenAI site tools](https://learn.chatgpt.com/docs/webmcp); [Intent to Experiment thread](https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8/m/OJxuQRP3AAAJ)
- Complex UIs "may need refactoring or extra JavaScript to manage state". — [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp)

### Inferences

**Recommended PoC path for a TypeScript + React + Next.js developer (composed from the verified pieces above; the combined code below is my assembly, not copied from a single source, and has not been executed):**

1. Chrome Stable 159+, enable `chrome://flags/#enable-webmcp-testing`, relaunch. Run the app on `http://localhost:3000`.
2. `npm i use-webmcp-tool` and `npm i -D webmcp-types`; add `"types": ["webmcp-types"]` to `tsconfig.json`.
3. Optional, so the code also runs in browsers without native support: `npm i @w3c/webmcp-polyfill` and create `instrumentation-client.ts` containing `import "@w3c/webmcp-polyfill/auto";`.
4. Add one read-only tool and one mutating tool in a Client Component:

```tsx
'use client';
// Assembled example. API surface: use-webmcp-tool 0.4.0, spec draft 2026-12-08, Chrome 159.
import { useWebMCP } from 'use-webmcp-tool';

export function CartTools({ items, addItem }: {
  items: { sku: string; qty: number }[];
  addItem: (sku: string, qty: number) => Promise<void>;
}) {
  useWebMCP({
    name: 'get_cart',
    description: 'Returns the items currently in the shopping cart.',
    annotations: { readOnlyHint: true },
    execute: async () => ({ items }),
  });

  useWebMCP({
    name: 'add_to_cart',
    description: 'Adds a product to the shopping cart by SKU.',
    inputSchema: {
      type: 'object',
      properties: {
        sku: { type: 'string', description: 'Product SKU' },
        qty: { type: 'number', description: 'Quantity, 1 or more' },
      },
      required: ['sku'],
    },
    execute: async ({ sku, qty = 1 }: { sku: string; qty?: number }) => {
      if (typeof sku !== 'string' || !Number.isInteger(qty) || qty < 1) {
        throw new Error('Invalid input: sku must be a string and qty a positive integer.');
      }
      await addItem(sku, qty);
      return `Added ${qty} x ${sku} to the cart.`;
    },
  });

  return null;
}
```

5. Verify without an LLM: DevTools > Application > WebMCP > select tool > "Run tool".
6. Verify with an LLM: Model Context Tool Inspector (Gemini API key) or the GoogleChromeLabs example extension (supports Anthropic models through its local server).
7. Optional, Claude Code: add `chrome-devtools-mcp@latest --categoryExperimentalWebmcp` as an MCP server and ask it to `list_webmcp_tools` / `execute_webmcp_tool`; or add the `@mcp-b/webmcp-local-relay` server plus the embed script.
8. Optional declarative step: add `toolname` / `tooldescription` to one existing form and handle `e.agentInvoked` + `e.respondWith(...)`.
9. Production exposure would additionally need an origin-trial token (Chrome 149–162) and should be treated as experimental.

- Pin exact package versions in the PoC and record the Chrome version tested; given the pace of change (two-week Chrome releases, several WebMCP changes per quarter), a PoC written today should be expected to need small fixes within one or two milestones.
- If the PoC uses `@mcp-b/global`, remember it swaps `document.modelContext` for its own object; test native-only and MCP-B-enabled paths separately.

### Gaps
- No source quantifies how many end users currently have an agent that will call these tools; the PoC audience is developers and testers.
- I did not run any of the code; all "working example" claims rest on the cited primary documentation, not on execution.
- Mobile/Android behaviour: Chrome Status lists Android milestones for the trial (149–156) but I found no Android-specific developer guidance.
- Behaviour of tools across client-side route changes in the Next.js App Router with respect to agent tool-list refresh was not found in any source beyond the generic SPA `onRouteChange` sample.
