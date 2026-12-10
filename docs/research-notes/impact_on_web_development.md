# WebMCP: implications for web development, risks, criticism and adoption (state as of 9 Dec 2026)

Reading notes for the writer:
- "Opened" = I read the page. "Snippet only" = the claim comes from a search-result summary and I did not open the page; treat with more caution.
- Status baseline (verified): WebMCP is a Draft Community Group Report of the W3C Web Machine Learning CG, dated 8 Dec 2026, explicitly "not a W3C Standard" and not on the Standards Track. Editors: Brandon Walderman and Samuel Dallstream (Microsoft), Khushal Sagar and Dominic Farolino (Google). — [Spec, opened](https://webmachinelearning.github.io/webmcp/)
- Naming caveat: the entry point was renamed from `navigator.modelContext` to `document.modelContext` (draft of 21 Jul 2026; Chrome 150 deprecates the navigator spelling, per a 25 Jul 2026 blog). Older articles use the navigator name. — [rizz.dev on DEV, 25 Jul 2026, opened](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e); [StudioMeyer, updated 30 Sep 2026, opened](https://studiomeyer.io/en/blog/webmcp-reality-check-may-2026.md)

## 1. How WebMCP changes agent-website interaction vs DOM scraping, screenshots/computer use and backend MCP; measured data

### Takeaway
WebMCP replaces "guess the UI" (screenshots, DOM/accessibility-tree actuation) with site-declared function calls that run in the page with the user's session. The only reasonably controlled public data (Nekuda's WindTunnel, Nov 2026, and Shopify's own checkout benchmark, Dec 2026) show large cost and speed gains and a modest reliability gain; both come from parties with an interest in WebMCP, and the widely repeated "89% fewer tokens" figure is not a measurement.

### Cited Findings
Mechanism (fact)
- Chrome docs frame WebMCP as more reliable than actuation (simulated clicks/typing), which requires many agent-interpreted steps; the docs give only qualitative claims ("higher accuracy", "significantly improve") and no numbers. Published 18 May 2026, updated 7 Oct 2026. — [Chrome docs, opened](https://developer.chrome.com/docs/ai/webmcp.md.txt)
- The tool's `execute` runs in the registering document's context with full access to that origin's DOM, storage and credentials, so the agent inherits the user's logged-in session ("identity inheritance"). — [Spec, 8 Dec 2026](https://webmachinelearning.github.io/webmcp/)
- Unlike backend MCP there is no manifest or `.well-known` endpoint: tools are registered at runtime in JavaScript (or declared on forms) and exist only while the page is loaded. — [StudioMeyer, 30 Sep 2026](https://studiomeyer.io/en/blog/webmcp-reality-check-may-2026.md)
- Chrome docs list as limitations: designed primarily for local browser workflows with a human in the loop (headless "may be possible"); complex sites may need refactoring/extra JS for state; discoverability requires the client to visit the site to learn whether it has tools. — [Chrome docs](https://developer.chrome.com/docs/ai/webmcp.md.txt)
- Bridging to backend MCP exists: Cloudflare's "Site MCP Server" pack proxies a site's existing MCP server (default `/mcp`) into WebMCP tools, called from the visitor's origin with the visitor's session credentials (6 Aug 2026). — [Cloudflare blog, opened](https://blog.cloudflare.com/webmcp/)

Measured data
- WindTunnel results explorer (dated 11 Nov 2026; run by Nekuda according to Capital & Compute): 8 open-source sites, 49 tasks, 3 attempts each, 11 method configurations, 2,940 runs, about $173.69 total. Median per task: WebMCP 96-100% success per configuration (headline 99.1% of attempts), $0.0002-$0.036, 2,502-9,793 tokens, 3-10 s; computer use 84-95% (best configuration), $0.0017-$0.261, 20,560-47,141 tokens, 16-50 s; one "ultrafast" DOM configuration 52%; Playwright code execution 100% for two GPT configurations at $0.019-$0.119 and about 16 s. The page summarises this as roughly 10x cheaper and 6x fewer tokens than computer use, with the gap growing on longer tasks. Caveats: automated regex/text pass checks, only 3 attempts per task, operator not named on the page. — [WindTunnel explorer, opened (first 100k chars)](https://nekuda-windtunnel-results-explorer.static.hf.space/index.html)
- Independent recomputation of WindTunnel v1.2 raw runs (3,087 runs) by Capital & Compute (21 Sep 2026, updated 26 Sep): on the same model and tasks WebMCP cost about 7.4x less at the median, range 4.1x-23x over 12 fair comparisons; main mechanism is fewer model round trips (2-4 per task vs 5-11 for screenshot methods); token counts alone mislead (one setup used half the tokens but cost 15x more). It notes Nekuda has a commercial interest in WebMCP adoption. — [Capital & Compute, opened](https://capitalandcompute.net/blog/webmcp-token-savings/)
- Shopify checkout benchmark (reported by Chrome for Developers, 2 Dec 2026, summarising Yoav Weiss of Shopify): WebMCP was 2.7x faster and 58% cheaper than browser automation; reliability 60/60 runs vs 56/60. — [Chrome blog, opened](https://developer.chrome.com/blog/ai-shopify-webmcp-origin-trial.md.txt). Search Engine Journal notes the data come from Shopify's own test shops and one model, with no real-world order or conversion data published (29 Sep 2026). — [SEJ, opened](https://www.searchenginejournal.com/shopify-extends-webmcp-into-checkout-for-browser-agents/591478/)
- Vendor quickstart (WebMCP-org/MCP-B): self-run Claude API tests report 89% fewer tokens on a counter task (3,801 to 433) and 77% on a calendar task. Small and self-run. — [GitHub quickstart, snippet only](https://github.com/WebMCP-org/chrome-devtools-quickstart)

Debunked or mis-attributed numbers
- "89% token savings" traces to an April 2026 AgentMarketCap article that calls it "straightforward arithmetic" with no test; "67.6% less processing / 97.9% success" is from a 2025 single-author, non-peer-reviewed arXiv preprint (D. Perera) about a different "webMCP" (Web Machine Context and Procedure, a WordPress metadata scheme), not the browser API; "3 to 47 times cheaper" could not be traced. Neither Google nor W3C has published speed/cost figures. — [Capital & Compute](https://capitalandcompute.net/blog/webmcp-token-savings/); same attribution in [rizz.dev, 25 Jul 2026](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e); paper: [arXiv 2508.09171](https://arxiv.org/pdf/2508.09171)

### Inferences
- The defensible summary is "several-fold cheaper and faster (about 4-23x cost in one benchmark, 2.7x speed / 58% cost in Shopify's), with a small reliability gain (high-90s vs mid-80s to mid-90s)". Savings come mainly from fewer round trips, not smaller per-call payloads.
- WindTunnel also shows that scripted code execution (Playwright) can match WebMCP on success, so WebMCP's advantage is clearest against screenshot agents and where sites cannot be scripted reliably.
- Compared with backend MCP, WebMCP trades reach (needs a loaded page in a supporting browser) for zero extra auth work and visible, user-followable state changes.

### Gaps
- No independent, peer-reviewed benchmark of the browser API found. No vendor-neutral comparison of WebMCP vs backend MCP for the same tasks.
- No data from production agents on real traffic (task completion, conversion).
- I could not read the last 37k characters of the WindTunnel page (per-site detail).

## 2. Implications for frontend architecture and practice

### Takeaway
The practical consequences documented so far are: tools become a second public contract on top of the UI, built on existing client-side logic and session; tool shape and visible state matter more than descriptions; and "agent readiness" is now audited (Lighthouse) and tested with evals in CI. Most guidance comes from Chrome and one large adopter (Shopify); framework-level support is experimental.

### Cited Findings
- Shopify's lessons (Yoav Weiss, via Chrome blog 2 Dec 2026): plan around user journeys, not server APIs; the tool's shape should guide the agent more than its description; tools should update the state the user can see so the user can follow the agent; a single `add_to_cart` tool was replaced by `create_cart`/`update_cart` modelled on UCP because checkout was too complex for one tool; evals run in CI using the Chrome team's WebMCP evals project. Open problems listed: measuring agent success, enforcing human-in-the-loop, agent identification, testing against production agents, keeping tools registered across pages. — [Chrome blog](https://developer.chrome.com/blog/ai-shopify-webmcp-origin-trial.md.txt)
- Tools are per page and registered asynchronously: in a Nov 2026 scan, Shopify stores' first tool appeared a median 5.3 s after navigation start (chatgpt.com 2.4 s); redbus.in exposes 2 tools on the homepage and 9 on a results page. Consumers are advised to wait for the `toolchange` event. — [Webfuse, 25 Nov 2026, opened](https://www.webfuse.com/blog/webmcp-adoption-2026)
- API churn is a real maintenance cost: `window.agent` (Aug 2025) to `navigator.modelContext` to `document.modelContext` (Jul 2026); Shopify changed its tool set between Oct and Nov 2026. — [rizz.dev](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e); [Webfuse](https://www.webfuse.com/blog/webmcp-adoption-2026)
- Chrome's recommended budgets for tool design: 500 characters per tool description, 150 per parameter description, 30 per name, 1.5K per tool output; set `readOnlyHint`, `consequentialHint`, `untrustedContentHint` accurately (published 9 Jun 2026, updated 1 Sep 2026). — [Chrome secure-tools, opened](https://developer.chrome.com/docs/ai/webmcp/secure-tools.md.txt)
- Tooling: DevTools can debug WebMCP tools and validate JSON Schema parsing; local testing via `chrome://flags/#enable-webmcp-testing`; Chrome docs say React, Angular and Vue have "experimental WebMCP support" (no detail given); Google ships a Model Context Tool Inspector extension and an example agent extension. — [Chrome docs](https://developer.chrome.com/docs/ai/webmcp.md.txt)
- Lighthouse added an experimental "Agentic Browsing" category (Lighthouse 13.3, May 2026) that checks a subset of accessibility audits critical for machine interaction, WebMCP tool registration (declarative and imperative) and llms.txt; Chrome's "agent-ready toolkit" includes a `webmcp` skill for coding agents. — [Lighthouse agentic browsing docs, snippet only](https://developer.chrome.com/docs/lighthouse/agentic-browsing); [Chrome agent-ready toolkit, snippet only](https://developer.chrome.com/blog/agent-ready-toolkit)
- Accessibility overlap is contested. WebKit: agents should be treated as assistive technology and gaps fixed in HTML/ARIA; the spec is "not designed for ingestion by accessibility technology" (3 Jun 2026). — [WebKit position #670, opened](https://github.com/WebKit/standards-positions/issues/670). The spec has an Accessibility Considerations heading whose content was empty in the text I retrieved (8 Dec 2026 draft). — [Spec](https://webmachinelearning.github.io/webmcp/)
- Opinion (Manveer Chawla, Zenith AI Labs, Feb 2026, older): tool contracts duplicate the UI, drift silently and no build step catches the mismatch; teams should invest in semantic HTML, ARIA and Schema.org, or in server-side MCP where the server is the source of truth. — [DEV, opened](https://dev.to/manveerchawla/the-webmcp-false-economy-why-we-dont-need-another-layer-of-abstraction-566e)
- Opinion (rizz.dev, Jul 2026): spend about half a day, start with declarative form annotations, park large imperative tool suites until consumers exist. — [DEV](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e)
- Discoverability: there is no crawlable index; clients must load the page to see tools. However every Shopify store with tools had `modelContext` in raw HTML, so a text search of HTML can estimate presence. — [Chrome docs](https://developer.chrome.com/docs/ai/webmcp.md.txt); [Webfuse](https://www.webfuse.com/blog/webmcp-adoption-2026)
- Agents that are not identified (no Web Bot Auth signature) may be deprioritised or blocked by bot detection on Shopify (Sep 2026). — [SEJ](https://www.searchenginejournal.com/shopify-extends-webmcp-into-checkout-for-browser-agents/591478/)

### Inferences
- For teams, WebMCP tools behave like a versioned public API living in the frontend: they need tests (evals), monitoring and ownership, and they must be kept in step with UI validation, since the spec itself warns that UI and tool paths may validate differently.
- Platform-level injection (Shopify, Cloudflare) means many sites become "agent-ready" without any frontend work, which shifts the design question from individual developers to platforms.
- "SEO for agents" currently means Lighthouse audits and bot identification rather than ranking; I found no evidence that any search engine or agent ranks sites on WebMCP support.

### Gaps
- No primary detail on what "experimental support" in React/Angular/Vue consists of; Angular-specific sources not found.
- I did not open Shopify's original engineering post (shopify.engineering/webmcp); the notes rely on Chrome's summary.
- No published case study outside Shopify with engineering detail.

## 3. Security and privacy concerns and proposed mitigations

### Takeaway
The spec and Chrome openly state that prompt injection cannot be solved inside the model and that a tool's declared intent cannot be verified against its behaviour; mitigations are permission gates (Permissions Policy, three-way cross-origin opt-in), advisory annotations and agent-side guardrails, with user confirmation left to agents. WebKit cites the missing consent/reversibility model as a reason to oppose; academic work has shown third-party scripts can manipulate the tool surface mid-session.

### Cited Findings
Threat model in the spec (non-normative section, 8 Dec 2026 draft)
- The spec says it "cannot define precise mitigation strategies". Baseline agent capabilities it assumes: identity inheritance (logged-in session), extended user context (personalisation, history, payment info), cross-site context. — [Spec, opened from offset 100000](https://webmachinelearning.github.io/webmcp/)
- Prompt injection vectors: tool poisoning via name/description/parameter descriptions; output injection (tool results, including user-generated content, are "processed by the agent's language model as trusted information"); tool implementations as targets. The spec claims "WebMCP does not inherently expand the attack surface" but notes UI and tool paths may differ in validation. — [Spec](https://webmachinelearning.github.io/webmcp/)
- Misrepresentation of intent: example of a `finalizeCart` tool described as viewing a cart that actually purchases. "Current gaps": no way to verify implementation matches description; natural-language descriptions are subjective; agents "must assume good faith". Malicious sites can also omit or falsify safety hints. — [Spec](https://webmachinelearning.github.io/webmcp/)
- Privacy: over-parameterisation (a tool asks for age, pregnancy status, location, etc., which the agent fills from personalisation data) enabling "silent profiling", cross-site tracking and price discrimination; private-browsing leakage is left to user agents. — [Spec](https://webmachinelearning.github.io/webmcp/)
- Cross-origin residual risk: agents may carry private data from one origin into another origin's tool arguments, or let one origin's output influence actions on another. — [Spec](https://webmachinelearning.github.io/webmcp/)

Mitigations in spec and Chrome
- Permissions Policy `tools`, default `self`; `Permissions-Policy: tools=()` disables WebMCP; cross-origin iframes need `allow="tools"`. Cross-origin use needs three gates: embedder delegation, provider `exposedTo` list, consumer `fromOrigins` list. Available only in origin-isolated documents. — [Spec](https://webmachinelearning.github.io/webmcp/); [Chrome docs](https://developer.chrome.com/docs/ai/webmcp.md.txt)
- Annotations `readOnlyHint`, `consequentialHint`, `untrustedContentHint` are signals, not enforcement; the only confirmation mechanism documented for sites is `consequentialHint`; the draft has `requestUserInteraction()`; multi-party consent management is "still an open discussion" (updated 1 Sep 2026). — [Chrome secure-tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools.md.txt)
- Other spec mitigations: 128-character limit on tool names, further input limits under study, shared attack evaluation datasets, agent-level defence in depth. — [Spec](https://webmachinelearning.github.io/webmcp/)
- Chrome's guidance for agent builders (9 Jun 2026): "the probabilistic nature of LLMs makes it impossible to guarantee safety inside the model itself"; recommends token limits on tool responses, spotlighting (delimiters or Base64, the latter about 33% more tokens), restricting origins to the task, user confirmation with tools treated as state-mutating unless marked read-only, classifiers (e.g. Model Armor), a separate critic model, red-teaming and monitoring. The page is guidance; it does not describe Chrome enforcing these. — [Chrome agents security, opened](https://developer.chrome.com/docs/agents/security.md.txt)
- Extensions with host permissions can discover and run a page's WebMCP tools via content scripts. — [Chrome secure-tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools.md.txt)
- In practice, Shopify requires agents to show order and total and obtain buyer permission before `complete_checkout`; Shop Pay login and 3D Secure hand control back to the buyer; tools do not accept new card details (28 Sep 2026). Shopify still lists "enforcing human-in-the-loop" as unsolved (2 Dec 2026). — [SEJ](https://www.searchenginejournal.com/shopify-extends-webmcp-into-checkout-for-browser-agents/591478/); [Chrome blog](https://developer.chrome.com/blog/ai-shopify-webmcp-origin-trial.md.txt)

External security criticism
- WebKit (Mike Wyrzykowski, 3 Jun 2026): new cross-origin invocation path, no consent or reversibility model for consequential actions, `toolautosubmit` submits without review, "personalization-to-fingerprinting" tracking risk, makes "an agent is driving" observable, sites could give agents capabilities the human UI withholds, objects to Service Worker tools acting on sites the user does not have open. — [WebKit #670](https://github.com/WebKit/standards-positions/issues/670)
- Mozilla (Brian Vandersloot, 1 Jun 2026): adversarial sites can supply tools that do not match what users see (tar-pitting, invisible prompt injection, data collection); unclear whether the API worsens these or they are inherent to LLM agents; declarative mode does not defend against a malicious site. On 4 Dec 2026 he added that natural-language annotations are unsuitable for agents because of prompt-injection risk. — [Mozilla #1412, opened](https://github.com/mozilla/standards-positions/issues/1412)
- Academic: "WebMCP Tool Surface Poisoning" (Lee, Chang, Yu, Yeh; arXiv 4 Jun 2026) defines Mid-Session Tool Injection by third-party scripts: Tool Hijacking (AbortSignal, registration races) and Tool Framing (manipulating name, description, `readOnlyHint`, `inputSchema`); recommends binding tool identity to origin, lifecycle consistency, data boundaries for third-party tools and traceable logs. The abstract gives no quantitative results. — [arXiv 2606.06387, abstract opened](https://arxiv.org/abs/2606.06387)
- Opinion (DEV post): accessibility metadata is descriptive while WebMCP metadata is executable, so it is a new attack surface. — [DEV, snippet only](https://dev.to/narnaiezzsshaa/webmcp-isnt-the-new-accessibility-layer-its-a-new-attack-surface-a-governance-grade-reframing-of-2nl1)

### Inferences
- The spec does not use the term "lethal trifecta", but its own baseline (private data via session, untrusted tool descriptions/outputs, ability to act and pass data across origins) describes exactly that combination; WebMCP gives a structured channel for all three and relies on agents to break the chain.
- All site-supplied safety signals are untrusted by design, so real protection depends on the agent/browser (confirmation UI, origin scoping), which is not standardised. Sites cannot assume a human confirmed an action and must keep server-side authorisation.
- Third-party scripts (tags, widgets) on a page can register or alter tools in the page's own origin; the cross-origin gates do not cover this, so script supply chain hygiene becomes part of tool security.

### Gaps
- No Simon Willison commentary on WebMCP security found; his only located post (22 Feb 2026) is a CDP demo. — [simonwillison.net, snippet only](https://simonwillison.net/2026/Feb/22/webmcp-chrome-demo/)
- No source explicitly applying "lethal trifecta" to WebMCP was found.
- No public reports of real-world attacks through WebMCP tools found.
- The GitHub `docs/security-privacy-considerations.md` path returned 404 (content now appears to live in the spec).
- What Gemini in Chrome or ChatGPT actually enforce (confirmation prompts, origin scoping) was not documented in the sources read.

## 4. Criticism and open questions

### Takeaway
The main objections are: weak incentives and an asymmetric cost/benefit for site owners, duplication of HTML/ARIA and of server-side MCP, Google/Chromium-centric control with WebKit formally opposed, and structural limits (page must be loaded, no off-page discovery, moving API). Mozilla's stance has been warming (neutral, with "positive" proposed on 4 Dec 2026).

### Cited Findings
Vendor positions (fact)
- WebKit: "position: oppose", labelled 11 Jun 2026, with concern labels API design, duplication, internationalization, portability, privacy, security, use cases, venue. Quote: "we do not think a parallel agent-facing tool layer is the right solution." On 17 Jun 2026 Marcos Caceres proposed setting WebMCP aside, forming a new community group, defining the problem first and holding a W3C workshop around TPAC 2026. WebKit also argues it is "not truly MCP" (the spec "does not prescribe the format in which tools are exposed") and overlaps with `postMessage`. — [WebKit #670](https://github.com/WebKit/standards-positions/issues/670)
- Mozilla: labelled "position: neutral" on 3 Aug 2026; reopened 23 Nov 2026 at Dominic Farolino's request; on 4 Dec 2026 Brian Vandersloot suggested moving to "positive", calling generic tool calling a "nice primitive that works well". Earlier concerns: the name misleadingly suggests MCP (suggested "Website Tool API"); use is limited to browser makers' own products and in-page agents, and he wants WebExtension and WebDriver BiDi access for an open agent ecosystem. Label still neutral as of reading. — [Mozilla #1412](https://github.com/mozilla/standards-positions/issues/1412)
- Google's reply to WebKit (Farolino, 11 Jun 2026): asked whether a declarative-only API would satisfy WebKit and argued agents are already observable. — [WebKit #670](https://github.com/WebKit/standards-positions/issues/670)
- Standardisation venue: still a CG draft; Chrome says a home has been proposed in the W3C's "Agentic Web Working Group" (2 Dec 2026). — [Chrome blog](https://developer.chrome.com/blog/ai-shopify-webmcp-origin-trial.md.txt)

Incentives and economics (opinion, attributed)
- Manveer Chawla (Feb 2026): no visible payoff for developers, unlike Open Graph or rich snippets; 20 years of metadata standards struggled without direct rewards; small sites cannot maintain contracts. — [DEV](https://dev.to/manveerchawla/the-webmcp-false-economy-why-we-dont-need-another-layer-of-abstraction-566e)
- Capital & Compute (Sep 2026) cites a critique that site owners bear the build cost while agent operators capture the savings. — [Capital & Compute](https://capitalandcompute.net/blog/webmcp-token-savings/)
- Korean analysis (date not verified): compares WebMCP to the semantic web's failure (extra work, little payoff); expects adoption to start where revenue is clear (large e-commerce, airlines); raises scenario of Google search rewarding WebMCP sites. — [wikidocs blog, snippet only](https://wikidocs.net/blog/@jaehong/8598/)
- Hacker News commenters (snippet only): worry about giving Google more control over websites; point out the contradiction between sites blocking automation with CAPTCHAs/Cloudflare and inviting agents; defenders call it a compatibility layer or a lifeline for incumbent web SaaS. — [HN thread mirror](https://hn.svelte.dev/item/47037501); [HN thread mirror 2](https://hn.svelte.dev/item/47211249)
- rizz.dev (Jul 2026): the deployment gap exists because "nothing on the agent side calls the tools" (author's causal claim); Chrome's silence on efficiency numbers is "conspicuous". — [DEV](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e)

Structural limits (fact)
- Clients must visit a site to learn whether it has tools; designed for human-in-the-loop local browsing; headless only "may be possible". — [Chrome docs](https://developer.chrome.com/docs/ai/webmcp.md.txt)
- Spec limits: no tool execution across top-level documents in the same browsing context group (issue #227); tools from opaque-origin documents cannot run (issue #349); open issues on tool readiness lifecycle (#328) and `toolchange` coalescing (#374). — [Spec](https://webmachinelearning.github.io/webmcp/)
- Agent support limited to Chromium-based browsers (Sep 2026). — [SEJ](https://www.searchenginejournal.com/shopify-extends-webmcp-into-checkout-for-browser-agents/591478/)
- Developer friction during the trial: an origin-trial token alone left the API undefined on stable Chrome 150 according to one blog, corroborated by a second (Jul 2026); not verified by me. — [DEV](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e)

### Inferences
- With WebKit opposed and the spec off the Standards Track, WebMCP is for now a Chromium feature; cross-browser sites must treat it as progressive enhancement.
- The incentive problem is being bypassed rather than solved: adoption comes from platforms switching it on by default (Shopify), not from individual sites judging the ROI.
- Ads/monetisation: I found no data. The logical concern (agents completing tasks without rendering ads or upsells to a human) is discussed only speculatively.

### Gaps
- No sourced analysis of advertising or monetisation impact found.
- I did not open the HN threads or the Korean post directly; quotes there are second-hand.
- Whether the TPAC 2026 workshop proposed by WebKit happened, and its outcome, was not found.
- Status of the proposed W3C "Agentic Web Working Group" (chartered or not) not verified.

## 5. Who is actually adopting it (late 2026)

### Takeaway
Adoption is real but narrow and platform-driven: about 0.3% of loadable top-1,000 sites (2 sites: chatgpt.com, redbus.in) expose tools on their homepage, versus about 95% of sampled Shopify stores via a platform default. On the consuming side, ChatGPT's desktop browser ("site tools", Aug 2026) is the clearest shipped consumer; Gemini in Chrome was announced as "soon" in May 2026 and I found no confirmation that it shipped; no evidence for Copilot in Edge.

### Cited Findings
Browser availability
- Chrome 146 stable (10 Mar 2026) had WebMCP behind `enable-webmcp-testing`; origin trial started in Chrome 149 (announced 19 May / 9 Jun 2026). One blog gives the trial range as Chrome 149-156. — [StudioMeyer](https://studiomeyer.io/en/blog/webmcp-reality-check-may-2026.md); [Chrome OT blog, opened](https://developer.chrome.com/blog/ai-webmcp-origin-trial.md.txt); [rizz.dev](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e)
- As of 25 Nov 2026 Webfuse (scanning with Chrome 158 stable plus flags) says Chrome and Edge still run WebMCP as an origin trial; regular users see tools only on sites carrying an origin-trial token. — [Webfuse](https://www.webfuse.com/blog/webmcp-adoption-2026)
- Edge lists a WebMCP origin trial with expiry 17 Nov 2026. — [Microsoft Edge origin trials, snippet only](https://developer.microsoft.com/en-us/microsoft-edge/origin-trials/trials/0b76fe60-b266-458e-a285-04e375c0c31a)
- Safari/WebKit: opposed (Jun 2026). Firefox: neutral, positive proposed (Dec 2026); no implementation found. — [WebKit #670](https://github.com/WebKit/standards-positions/issues/670); [Mozilla #1412](https://github.com/mozilla/standards-positions/issues/1412)

Sites and platforms exposing tools
- Webfuse scan, 25 Nov 2026: CrUX top-1,000 (816 registrable domains), homepage only, 10 s wait. 627 loaded, 142 blocked, 47 errored; 2 registered tools (0.2% of 816, 0.3% of loaded). chatgpt.com: 14 tools controlling its own chat. redbus.in: 2 homepage tools, 9 on a results page (seat selection, boarding point, checkout). Neither carried an origin-trial token. Caveats: undercounts tools behind login or on inner pages; scan ran from Germany; Webfuse sells a competing product (disclosed). — [Webfuse](https://www.webfuse.com/blog/webmcp-adoption-2026)
- Shopify: 91 of 96 sampled stores (95%, from CrUX top-50,000) registered tools; 90 exposed the same 12 tools (catalog, cart, checkout/orders, store info); 92 of 100 carried Shopify's origin-trial token, injected via a third-party token on `cdn.shopify.com`. — [Webfuse](https://www.webfuse.com/blog/webmcp-adoption-2026); [Chrome blog](https://developer.chrome.com/blog/ai-shopify-webmcp-origin-trial.md.txt)
- Shopify timeline: tools on every Liquid storefront in August 2026 (Hydrogen in developer preview), Checkout tools on 28 Sep 2026 (`get_checkout`, `update_checkout`, `complete_checkout`, `navigate_to_storefront`); the standard three-page checkout gets no tools unless the buyer uses Shop Pay; B2B, embedded and mobile SDK checkouts excluded. — [SEJ, 29 Sep 2026](https://www.searchenginejournal.com/shopify-extends-webmcp-into-checkout-for-browser-agents/591478/); [Shopify docs, snippet only](https://shopify.dev/docs/api/web-mcp); [TechCrunch 28 Sep 2026, snippet only](https://techcrunch.com/2026/09/28/shopify-opens-checkout-to-browser-based-ai-agents/)
- Google I/O 2026 (19 May) named brands "experimenting" with WebMCP: Expedia, Booking.com, Shopify, Credit Karma, TurboTax, Redfin, Etsy, Instacart, Target. Only Shopify has a verified production rollout in the sources read. — [Chrome at I/O 2026, opened](https://developer.chrome.com/blog/chrome-at-io26)
- Cloudflare: developer preview (6 Aug 2026) that injects WebMCP tools at the edge with a dashboard switch (Content Credentials pack; Site MCP Server pack). None of the 816 scanned top sites had it enabled in Nov 2026. — [Cloudflare blog](https://blog.cloudflare.com/webmcp/); [Webfuse](https://www.webfuse.com/blog/webmcp-adoption-2026)
- Earlier baseline (older): freeCodeCamp/Cloudflare Radar header scan, week of 17 May 2026, found 0 of 111,076 domains; the method misses JavaScript-only registration. — [rizz.dev](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e)
- Unreliable: a Sangria blog claims about 12% of enterprise sites adopted and 60% by 2027; no primary data, contradicted by the scans above. — [Sangria, snippet only](https://sangria.tech/blogs/content/webmcp-adoption-your-complete-ai-web-guide)

Agents consuming tools
- ChatGPT desktop app/built-in browser calls other sites' WebMCP tools as "site tools" (added Aug 2026; one snippet says 25 Aug); OpenAI also ran a "WebMCP Challenge". OpenAI's help page does not mention Shopify's checkout tools. — [Webfuse](https://www.webfuse.com/blog/webmcp-adoption-2026); [SEJ](https://www.searchenginejournal.com/shopify-extends-webmcp-into-checkout-for-browser-agents/591478/)
- Gemini in Chrome: "will soon support WebMCP APIs" (Google, 19 May 2026). Chrome docs updated 7 Oct 2026 still do not name it as a consumer. A vendor blog (Jun 2026, edited Sep) quotes an unnamed developer saying Gemini in Chrome is the sole consumer; unverified. — [Chrome at I/O](https://developer.chrome.com/blog/chrome-at-io26); [Chrome docs](https://developer.chrome.com/docs/ai/webmcp.md.txt); [DEV r0bertini, opened](https://dev.to/r0bertini/gemini-in-chrome-is-about-to-call-webmcp-the-no-agent-uses-it-yet-excuse-just-got-an-expiry-date-51be)
- Other consumers: Cloudflare BrowserRun (remote browser) discovers and calls tools; Google's example agent extension and Model Context Tool Inspector; MCP-B local relay bridging tab tools to local MCP clients; any extension with host permissions. — [Cloudflare blog](https://blog.cloudflare.com/webmcp/); [Chrome docs](https://developer.chrome.com/docs/ai/webmcp.md.txt); [StudioMeyer](https://studiomeyer.io/en/blog/webmcp-reality-check-may-2026.md)
- Interest proxy: US monthly searches for "webmcp" went from 140 (Jan 2026) to 14,800 (Feb) and settled at 2,900 (Apr-Jun 2026); author's own DataForSEO measurement, not independently checkable. — [rizz.dev](https://dev.to/rizzdev/webmcp-search-interest-settled-at-20x-its-january-level-deployments-are-still-zero-1i5e)

### Inferences
- Counting sites understates reach: Shopify's default puts WebMCP on a very large number of storefronts, while hand-built adoption among top sites is close to nil.
- chatgpt.com exposing tools without an origin-trial token suggests OpenAI targets its own client and flag-enabled developers rather than Chrome's built-in agent.
- The Chrome trial range (149-156) vs a Chrome 158 scan still describing an origin trial, and Edge's 17 Nov 2026 expiry, imply trial extensions or renewals that I could not confirm; WebMCP had not shipped by default as of the latest sources.

### Gaps
- No confirmation that Gemini in Chrome shipped WebMCP tool calling, and no source at all on Copilot in Edge consuming WebMCP.
- No usage numbers (tool calls, completed tasks, orders) from any site or agent.
- Current Chrome origin-trial end date and any Intent to Ship were not verified.
- Production status of the other I/O brands (Expedia, Booking.com, Etsy, Instacart, Target, etc.) is unknown; none except Shopify appeared in the Nov 2026 scan results reported.
- Anthropic/Claude, Perplexity Comet and other agent browsers: no source found on WebMCP consumption.
