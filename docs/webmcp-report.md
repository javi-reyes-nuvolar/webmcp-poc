# WebMCP exposes your website as tools for agents

WebMCP is an experimental browser API (`document.modelContext`) that lets a page register JavaScript functions as "tools" with a name, a description and a JSON Schema, so that an AI agent can invoke them directly instead of guessing the interface from screenshots or simulated clicks. As of 9 December 2026 **it is not a standard and is not enabled by default in any browser**: it is a draft from a W3C Community Group, only Chrome and Edge implement it, in origin trial, WebKit formally opposes it and Mozilla remains neutral, leaning positive. For web development it means that tools become a second public contract of the frontend, alongside the visual interface, which has to be designed, tested and maintained. The few public benchmarks, all from interested parties, point to runs several times cheaper and faster than screenshot-based automation, with a modest reliability improvement. Real adoption is narrow and driven by platforms: Shopify enables it by default in its stores, while among the top 1,000 sites only two expose tools on their home page. Building a proof of concept in Next.js takes a few hours with Chrome 159, a flag, the `use-webmcp-tool` hook and the WebMCP panel in DevTools. It is best treated as progressive enhancement, and breaking changes should be expected: the API has changed in almost every Chrome version since 147 and another redesign is under way.

## A browser API that borrows MCP's vocabulary, not its protocol

The specification defines it in one sentence: the API lets web applications offer JavaScript-based tools to AI agents ([specification](https://webmachinelearning.github.io/webmcp/)). The page calls `document.modelContext.registerTool()` with a name, a description, an `inputSchema` and an `execute` callback; the browser's agent, or one connected to it, discovers those tools and runs them. The callback runs in the context of the document that registered it, with access to the DOM, storage and credentials of that origin, so **the agent inherits the user's already signed-in session** with no additional authentication work ([specification](https://webmachinelearning.github.io/webmcp/)). The stated goals are flows with a person supervising, more reliability than DOM scraping and reuse of existing client code; fully autonomous flows without an interface and replacing backend integrations such as MCP are explicitly out of scope ([repository README](https://github.com/webmachinelearning/webmcp)).

The name is confusing. WebMCP shares vocabulary with MCP (tools, schemas, parameters), but it does not implement the protocol or define any transport format, and Mozilla calls it misleading for that reason ([Mozilla's position](https://github.com/mozilla/standards-positions/issues/1412)). The practical difference is one of location: an MCP server lives in the backend, with its own authentication and outside the page, while a WebMCP tool exists only while the tab is open, has no manifest or `.well-known` endpoint, and a client has to visit the site to find out whether it offers anything ([Chrome documentation](https://developer.chrome.com/docs/ai/webmcp)). The two approaches are complementary, and bridges already exist in both directions: Cloudflare projects an existing MCP server as WebMCP tools from the edge ([Cloudflare](https://blog.cloudflare.com/webmcp/)), and the MCP-B relay exposes a tab's tools to local MCP clients ([MCP-B](https://docs.mcp-b.ai/packages/webmcp-local-relay/reference)).

The proposal was published on 13 August 2025, signed jointly by engineers from Microsoft and Google, and is incubated in the W3C Web Machine Learning Community Group ([README](https://github.com/webmachinelearning/webmcp)). Its community predecessor is MCP-B, a Chrome extension created in early 2025 by Alex Nahas, according to technical notes from another W3C group ([AI KR CG notes](https://w3c-cg.github.io/aikr/webMCP/webmcp-technical-notes.html)).

The API has two faces with very different status. The **imperative** one is the one in the specification: `registerTool`, `getTools`, `executeTool` and `waitForToolsUntil`, plus the `toolchange`, `toolactivated` and `toolcancel` events, all restricted to secure contexts and governed by the `tools` Permissions Policy ([specification source](https://raw.githubusercontent.com/webmachinelearning/webmcp/main/index.bs)). The **declarative** one turns a `<form>` into a tool with the `toolname`, `tooldescription`, `toolparamdescription` and `toolautosubmit` attributes, but **it is not part of the specification**: it lives in a separate explainer and in the Chromium implementation ([README](https://github.com/webmachinelearning/webmcp); [declarative API in Chrome](https://developer.chrome.com/docs/ai/webmcp/declarative-api)). The Chrome team itself invests more in the imperative one because it is the most used in the origin trial ([blink-dev thread](http://www.mail-archive.com/blink-dev@chromium.org/msg17895.html)).

## Only Chromium implements it, in trials and with the API in motion

The formal status is "Draft Community Group Report" dated 8 December 2026, outside the W3C Standards Track ([specification](https://webmachinelearning.github.io/webmcp/)). Chrome has had it behind a flag since version 146 and in origin trial since 149; the trial, initially approved until 156 with an estimated launch in 157, was **extended to version 162** because feedback motivated API changes, and Chrome Status keeps the feature as "Proposed" ([Intent to Experiment](https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8); [Chrome Status](https://chromestatus.com/feature/5117755740913664)). There is no Intent to Ship. In October the team asked for an exception to the origin trial usage limit because the API already appeared in around **0.51% of Chrome page loads**, almost all of it tool registration, with invocations several orders of magnitude lower ([blink-dev thread](http://www.mail-archive.com/blink-dev@chromium.org/msg17895.html)). Edge has run its own origin trial since version 150; Microsoft's page, read on 9 December, gives an expiry of 30 March 2027, although an earlier search result showed 17 November 2026, which suggests an extension ([Edge origin trial](https://developer.microsoft.com/en-us/microsoft-edge/origin-trials/trials/0b76fe60-b266-458e-a285-04e375c0c31a)). Firefox and Safari have no implementation ([implementation status](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md)).

Consensus among engines is still not settled. WebKit marked "oppose" on 11 June 2026: it rejects a parallel agent-oriented layer, argues that agents should be treated as assistive technology and the gaps fixed in HTML and ARIA, and points to the absence of a consent and reversibility model for consequential actions ([WebKit's position](https://github.com/WebKit/standards-positions/issues/670)). Mozilla labelled it "neutral" in August, reopened the evaluation in November, and on 4 December one of its engineers proposed moving to "positive", while keeping the concern about prompt injection through natural-language annotations ([Mozilla's position](https://github.com/mozilla/standards-positions/issues/1412)). On that same 4 December the W3C TAG published a formal comment with reservations about the name, the risk of a "semantic fork" of the web, agent-only sites, JSON Schema and internationalization, with no final resolution ([TAG review](https://tag-github-bot.w3.org/gh/w3ctag/design-reviews/1238)).

For anyone writing code, the immediate consequence is that **most tutorials from 2025 and early 2026 are broken**. Chrome's changelog documents it version by version ([API updates](https://developer.chrome.com/docs/ai/webmcp/updates)):

| Chrome | Change |
|---|---|
| 147 | `provideContext()` and `clearContext()` are removed |
| 148 | `unregisterTool()` is removed; unregistering is done with `AbortSignal`. `toolparamtitle` is removed |
| 149 | The origin trial starts; `untrustedContentHint` is added |
| 150 | `navigator.modelContext` is deprecated in favour of `document.modelContext` |
| 151 | `registerTool()` returns a `Promise` |
| 152 | `navigator.modelContext` is removed |
| 153 | `execute(input, { signal })`; unregistering no longer cancels in-flight executions |
| 154 | `consequentialHint` is added |
| 155 | `executeTool()` takes an object instead of a JSON string |
| 156 | `toolactivated` and `toolcancel` move from `window` to `document.modelContext`; `debugging` annotation |
| 159 | `outputSchema` support |
| 160 | `waitForToolsUntil()`; the `Tool` interface replaces `RegisteredTool` |

The stable version of Chrome on the day of this research is 159 and the beta is 160 ([chromiumdash](https://chromiumdash.appspot.com/fetch_releases?channel=Stable&platform=Mac&num=1)). The `requestUserInteraction` method that appears in old guides is not in the current IDL; user confirmation is now expressed with the `consequentialHint` annotation, and it is the agent or the browser that decides whether to ask ([secure tools in Chrome](https://developer.chrome.com/docs/ai/webmcp/secure-tools)).

And another change is coming. On 2 December 2026 a "generic tool calling" explainer was merged, a direct response to Mozilla's objections, which proposes moving registration to `window.toolManager`, discovery to `window.getTools()` and execution to `tool.execute()`, separating a generic primitive for calls between web contexts from the model-specific layer; the next day Chromium added a prototype behind the `WebMCPv2` flag ([PR #375](https://github.com/webmachinelearning/webmcp/issues/375); [explainer](https://github.com/webmachinelearning/webmcp/blob/main/generalized-tool-calling.md)). The specification still describes `document.modelContext`, so today that is the API to program against, but another rename in 2027 is the most likely scenario, and the name "WebMCP" itself is under discussion.

## Tools become a second public contract of the frontend

The argument in favour is economic. In Nekuda's WindTunnel benchmark (November 2026; 49 tasks on 8 open-source sites, 2,940 runs) WebMCP completed between 96% and 100% of tasks depending on configuration, against 84-95% for the best computer-use configuration, at a cost roughly **10 times lower and with 6 times fewer tokens** ([WindTunnel](https://nekuda-windtunnel-results-explorer.static.hf.space/index.html)). An independent recalculation on the raw data of an earlier version puts the median saving at 7.4 times, with a range of 4.1 to 23, and attributes it mainly to fewer round trips with the model (2-4 per task against 5-11), not to smaller messages ([Capital & Compute](https://capitalandcompute.net/blog/webmcp-token-savings/)). Shopify measured in its checkout **2.7 times more speed and 58% lower cost** than browser automation, with 60 of 60 runs correct against 56 of 60 ([Chrome blog](https://developer.chrome.com/blog/ai-shopify-webmcp-origin-trial)).

Those figures have to be read with caution. Nekuda has a commercial interest in adoption, Shopify's data comes from its own test stores with a single model, and there is no independent peer-reviewed benchmark or real traffic data ([Search Engine Journal](https://www.searchenginejournal.com/shopify-extends-webmcp-into-checkout-for-browser-agents/591478/)). The most repeated figure, "89% fewer tokens", is not a measurement of the standard: it comes from an arithmetic calculation in an April 2026 article and from small tests by a vendor, and other frequently cited figures come from a preprint about a different project with the same name ([Capital & Compute](https://capitalandcompute.net/blog/webmcp-token-savings/)). The same WindTunnel also shows that Playwright code execution reaches 100% success in some configurations, so WebMCP's advantage is clear against screenshot agents, not against every alternative.

For architecture, the best documented lesson is Shopify's: plan tools around user journeys and not around server APIs; let the shape of the tool guide the agent more than its description; always update the visible state so the person can follow what the agent is doing; and run evaluations in CI. Its single `add_to_cart` tool ended up split into `create_cart` and `update_cart` because the checkout was too complex for one tool ([Chrome blog](https://developer.chrome.com/blog/ai-shopify-webmcp-origin-trial)). Chrome's best practices go the same way: one function per tool, a single application service shared between the interface, the tools and the tests, resolve the call only when the state reflects the change, and "validate strictly in code, loosely in the schema" ([best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)). That last point is not style but necessity: the schema is not enforced for you, and in independent tests with the ChatGPT browser, calls reached the handler with required fields missing, with wrong types and with extra properties ([MCP-B probe](https://docs.mcp-b.ai/reference/webmcp/codex-site-tools)). The strongest criticism of all this is that the tool contract duplicates the interface and can drift from it silently without any build step detecting it ([Manveer Chawla on DEV](https://dev.to/manveerchawla/the-webmcp-false-economy-why-we-dont-need-another-layer-of-abstraction-566e)).

Security is the weakest point and the specification admits it. It cannot define precise mitigations; it acknowledges that there is no way to verify that a tool does what its description says, that results can inject instructions into the model, and that a tool can ask for more parameters than it needs in order to profile the user ([specification](https://webmachinelearning.github.io/webmcp/)). The `readOnlyHint`, `consequentialHint` and `untrustedContentHint` annotations are signals, not guarantees ([secure tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools)). An academic paper also describes how third-party scripts on the same page can hijack or reframe tools mid-session ([arXiv 2606.06387](https://arxiv.org/abs/2606.06387)). Two practical rules follow: authorization has to stay on the server, because the site cannot assume that a person confirmed the action, and third-party script hygiene becomes part of tool security. Shopify, which requires agents to show the order and total before `complete_checkout`, still lists "ensuring human oversight" as an unsolved problem ([Chrome blog](https://developer.chrome.com/blog/ai-shopify-webmcp-origin-trial)).

As for who uses it, a scan on 25 November 2026 found tools on the home page of only **2 of 627 loaded sites from the top 1,000** (chatgpt.com and redbus.in), against **91 of 96 Shopify stores** sampled, almost all with the same 12 tools injected by the platform ([Webfuse](https://www.webfuse.com/blog/webmcp-adoption-2026)). The author of the scan sells a competing product and only looks at home pages, but the pattern is clear: adoption arrives because platforms enable it by default, not because each site works out its return. On the consumer side, the browser built into the ChatGPT desktop app calls these tools "site tools" ([OpenAI](https://learn.chatgpt.com/docs/webmcp)) and Brave Leo announces it for January 2027 ([implementation status](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md)). Google said in May that Gemini in Chrome would support it "soon" ([Chrome at I/O 2026](https://developer.chrome.com/blog/chrome-at-io26)); no primary source consulted confirms that it already does, and no information was found about Copilot in Edge or Anthropic's products.

## A proof of concept in Next.js fits in an afternoon

The shortest path starts from stable Chrome 159, the `chrome://flags/#enable-webmcp-testing` flag enabled and the application served on `http://localhost`, which counts as a secure context ([Chrome documentation](https://developer.chrome.com/docs/ai/webmcp)). On that base two packages are enough: `use-webmcp-tool` (0.4.0), the React hook maintained by the Chrome team, and `webmcp-types` (0.2.1), the official types, which are enabled by adding `"types": ["webmcp-types"]` to `tsconfig.json` and require TypeScript 5.0 or later ([use-webmcp-tool](https://www.npmjs.com/package/use-webmcp-tool); [webmcp-types](https://www.npmjs.com/package/webmcp-types)). The hook registers the tool when the component mounts, unregisters it when it unmounts and does nothing where the API does not exist, which fits the progressive enhancement approach.

The following component combines a read tool and a write tool. It is assembled from the documented examples, **it has not been run**, and exact versions should be pinned before copying it:

```tsx
'use client';
// use-webmcp-tool 0.4.0 · specification draft of 2026-12-08 · Chrome 159
import { useWebMCP } from 'use-webmcp-tool';

type Item = { sku: string; qty: number };

export function CartTools({ items, addItem }: {
  items: Item[];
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
      // The schema is not enforced: validate here.
      if (typeof sku !== 'string' || !Number.isInteger(qty) || qty < 1) {
        throw new Error('Invalid input: sku must be a string and qty a positive integer.');
      }
      await addItem(sku, qty); // same logic the interface button uses
      return `Added ${qty} x ${sku} to the cart.`;
    },
  });

  return null;
}
```

Verification needs no model: in DevTools, the Application panel includes a WebMCP section with the available tools and an invocation log, and lets you fill in parameters and press "Run tool" ([DevTools WebMCP panel](https://developer.chrome.com/docs/devtools/application/webmcp)). To test with an LLM there are two extensions: Model Context Tool Inspector, which asks for a Gemini API key, and the sample agentic extension from GoogleChromeLabs, whose local server supports models from Google, OpenAI, Anthropic or Ollama and asks for permission before running tools without `readOnlyHint` ([webmcp-extension](https://github.com/GoogleChromeLabs/webmcp-extension)). If the goal is for Claude Code or another coding agent to call the tools, the path of least friction is the official Chrome DevTools MCP server with the experimental category enabled, which adds `list_webmcp_tools` and `execute_webmcp_tool` without touching the page:

```json
"args": ["chrome-devtools-mcp@latest", "--categoryExperimentalWebmcp"]
```

The alternative is `@mcp-b/webmcp-local-relay`, which connects a normal tab to MCP clients over stdio through an embedded script and a loopback WebSocket; its documentation still pins version 6 in the script URL while npm publishes 7.0.0, so the version has to be checked before copying it ([MCP-B relay](https://docs.mcp-b.ai/packages/webmcp-local-relay/reference)).

Several details specific to React and Next.js save time. Hooks only work in Client Components. If the code should also run in browsers without native support, `@w3c/webmcp-polyfill` is imported in `instrumentation-client.ts` (Next.js 15.3 or later), not in a Server Component; the polyfill offers the API for registering and testing, but **it does not connect to any real agent** and does not cover declarative forms ([W3C polyfill](https://www.npmjs.com/package/@w3c/webmcp-polyfill)). There are two different hooks that export the same `useWebMCP` name, Chrome's and MCP-B's (`usewebmcp`), with incompatible return values, and `@mcp-b/global` replaces `document.modelContext` with its own object, so it is best to choose a single stack per project ([usewebmcp reference](https://docs.mcp-b.ai/packages/usewebmcp/reference); [@mcp-b/global reference](https://docs.mcp-b.ai/packages/global/reference)). In JSX, the declarative attribute must be written `toolautosubmit=""`, because React drops unknown attributes with a boolean value ([react-webmcp reference](https://docs.mcp-b.ai/packages/react-webmcp/reference)). `registerTool` is asynchronous and can reject, for example because of a duplicate name or the Permissions Policy. And tools registered late, after hydration or a data load, can go unnoticed by an agent that reads the list early: `waitForToolsUntil()` solves that race, but it arrives with Chrome 160 and has to be invoked with optional chaining until then ([API updates](https://developer.chrome.com/docs/ai/webmcp/updates)).

On design, Chrome recommends budgets of 30 characters per name, 500 per tool description, 150 per parameter description and 1.5K per output ([secure tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools)). Using `snake_case` prevents the MCP-B relay from renaming tools. The examples in the GoogleChromeLabs/webmcp-tools repository, among them a React flight search demo and an evaluations CLI, are the best up-to-date reference material ([webmcp-tools](https://github.com/GoogleChromeLabs/webmcp-tools)). Exposing the proof of concept to real users would also require an origin trial token and accepting that the API will shift underfoot.

## Conclusion

The reasonable decision today is not "adopt WebMCP" but to prepare the application for any tool layer. The work that keeps its value whatever happens with the name, with `window.toolManager` or with Apple's stance is the same work the best practices ask for: extract user actions into a single application service, with its own validation and authorization, that the interface, the tests and an eventual tool all invoke alike. With that base, WebMCP registration is an adapter of a few lines that can be rewritten painlessly when the API changes again, and the same service works for a backend MCP server if the use case does not require an open tab.

What a proof of concept cannot answer yet is who will call those tools. Supply grows by platform decision and verifiable demand is limited to the ChatGPT browser, extensions and developer tools. Three signals would change the calculation: a Chrome Intent to Ship after the trial ends in version 162, confirmation that Gemini in Chrome consumes third-party tools, and Mozilla's actual move to "positive". Until one of them arrives, the proportionate investment for a product team is an afternoon of exploration and a couple of tools behind feature detection, not a roadmap.
