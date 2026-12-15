"use client";

// A small notice above the WebMCP button while an agent is using one of the
// page's tools, visible with the panel closed. It listens to the standard
// `toolactivated` and `toolcancel` events, so it does not depend on the
// page's own wrappers; the activity log only says when the call is over.

import { useEffect, useState, useSyncExternalStore } from "react";
import { activityToast, msUntilChange, type ActivityEvent } from "@/lib/agentActivity";
import { getEntries, getServerEntries, isCall, logCancel, subscribe } from "@/lib/agentLog";
import { useT } from "@/lib/i18n/messages";
import { watchToolEvents } from "./modelContext";
import styles from "./agent.module.css";

export function AgentActivityToast() {
  const [event, setEvent] = useState<ActivityEvent | null>(null);
  const [now, setNow] = useState(0);
  const entries = useSyncExternalStore(subscribe, getEntries, getServerEntries);
  const t = useT();

  const pendingTools = entries.filter(isCall).filter((e) => e.status === "pending").map((e) => e.tool);

  useEffect(
    () =>
      watchToolEvents({
        activated: (tool) => {
          const at = Date.now();
          setNow(at);
          setEvent({ kind: "active", tool, at });
        },
        cancelled: (tool) => {
          const at = Date.now();
          logCancel(tool);
          setNow(at);
          setEvent({ kind: "cancelled", tool, at });
        },
      }),
    [],
  );

  // Re-read the clock when the toast can next change by time alone. A call
  // that settles after that re-renders through the log store, and `now`,
  // already past the minimum, then hides the toast.
  const wait = msUntilChange(event, pendingTools, now);
  useEffect(() => {
    if (wait === null) return;
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [wait]);

  const toast = activityToast(event, pendingTools, now);
  return (
    <div className={styles.toastSlot} role="status" aria-live="polite">
      {toast && (
        <p className={toast.kind === "active" ? styles.toast : styles.toastCancelled}>
          {toast.kind === "active" ? t("agent.using", { tool: toast.tool }) : t("agent.cancelled", { tool: toast.tool })}
        </p>
      )}
    </div>
  );
}
