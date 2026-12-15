// What the "agent is using a tool" toast shows. Driven by the WebMCP
// `toolactivated` and `toolcancel` events; the standard has no event for the
// end of a call, so the activity log's pending calls tell when it is over.

export type ActivityEvent = { kind: "active" | "cancelled"; tool: string; at: number };
export type ActivityToast = { kind: "active" | "cancelled"; tool: string };

/** An activated tool stays on screen at least this long, so fast calls do not flicker. */
export const MIN_ACTIVE_MS = 1500;
/** How long a cancellation stays on screen. */
export const CANCELLED_MS = 2000;

const timedFor = (event: ActivityEvent) => (event.kind === "active" ? MIN_ACTIVE_MS : CANCELLED_MS);

export function activityToast(event: ActivityEvent | null, pendingTools: readonly string[], now: number): ActivityToast | null {
  if (!event) return null;
  const timed = now - event.at < timedFor(event);
  const pending = event.kind === "active" && pendingTools.includes(event.tool);
  return timed || pending ? { kind: event.kind, tool: event.tool } : null;
}

/** When the toast can next change by time alone; null if only a settling call (or nothing) can change it. */
export function msUntilChange(event: ActivityEvent | null, pendingTools: readonly string[], now: number): number | null {
  if (!event) return null;
  const left = event.at + timedFor(event) - now;
  return left > 0 ? left : null;
}
