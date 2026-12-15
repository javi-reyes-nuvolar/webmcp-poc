// Follows the page's WebMCP context. The API can show up after hydration
// (extension or late polyfill), so it keeps looking for 10 s, like
// use-webmcp-tool does. Each watcher returns the function that stops it.

const DETECT_INTERVAL_MS = 500;
const DETECT_ATTEMPTS = 20;

/** Runs `attach` once `document.modelContext` exists; `attach` returns its own cleanup. */
function withModelContext(attach: (context: NonNullable<Document["modelContext"]>) => () => void): () => void {
  let detach = () => {};
  const tryAttach = () => {
    const context = document.modelContext;
    if (!context) return false;
    detach = attach(context);
    return true;
  };
  let attempts = 0;
  const timer = tryAttach()
    ? undefined
    : setInterval(() => {
        if (tryAttach() || ++attempts >= DETECT_ATTEMPTS) clearInterval(timer);
      }, DETECT_INTERVAL_MS);
  return () => {
    clearInterval(timer);
    detach();
  };
}

export function watchTools(onTools: (tools: WebMCP.Tool[]) => void): () => void {
  let cancelled = false;
  const stop = withModelContext((context) => {
    const refresh = () =>
      context.getTools().then((list) => {
        if (!cancelled) onTools(list);
      });
    context.addEventListener("toolchange", refresh);
    refresh();
    return () => context.removeEventListener("toolchange", refresh);
  });
  return () => {
    cancelled = true;
    stop();
  };
}

/**
 * Follows the standard WebMCP events that tell the page an agent started
 * (`toolactivated`) or cancelled (`toolcancel`) a call to one of its tools.
 */
export function watchToolEvents(handlers: { activated(tool: string): void; cancelled(tool: string): void }): () => void {
  return withModelContext((context) => {
    const onActivated = (event: WebMCP.ToolActivatedEvent) => handlers.activated(event.toolName);
    const onCancel = (event: WebMCP.ToolCancelEvent) => handlers.cancelled(event.toolName);
    context.addEventListener("toolactivated", onActivated);
    context.addEventListener("toolcancel", onCancel);
    return () => {
      context.removeEventListener("toolactivated", onActivated);
      context.removeEventListener("toolcancel", onCancel);
    };
  });
}
