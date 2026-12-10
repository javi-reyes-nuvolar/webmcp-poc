// Runs in the browser before hydration. Installs `document.modelContext`
// where the browser has no native WebMCP; it never replaces a native one.
// The polyfill lets you register, list and execute tools, but it does not
// connect them to any real browser agent.
import "@w3c/webmcp-polyfill/auto";
