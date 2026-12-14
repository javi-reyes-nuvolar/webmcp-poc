// Follows the page's WebMCP tool list. The API can show up after hydration
// (extension or late polyfill), so it keeps looking for 10 s, like
// use-webmcp-tool does. Returns the function that stops watching.

const DETECT_INTERVAL_MS = 500;
const DETECT_ATTEMPTS = 20;

export function watchTools(onTools: (tools: WebMCP.Tool[]) => void): () => void {
  let cancelled = false;
  let detach = () => {};
  const attach = () => {
    const context = document.modelContext;
    if (!context) return false;
    const refresh = () =>
      context.getTools().then((list) => {
        if (!cancelled) onTools(list);
      });
    context.addEventListener("toolchange", refresh);
    detach = () => context.removeEventListener("toolchange", refresh);
    refresh();
    return true;
  };
  let attempts = 0;
  const timer = attach()
    ? undefined
    : setInterval(() => {
        if (attach() || ++attempts >= DETECT_ATTEMPTS) clearInterval(timer);
      }, DETECT_INTERVAL_MS);
  return () => {
    cancelled = true;
    clearInterval(timer);
    detach();
  };
}
