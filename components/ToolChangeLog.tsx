"use client";

// Writes a line in the activity log whenever the page's tool list changes,
// e.g. `checkout` appearing once the cart has something in it. Changes arrive
// in bursts (one event per registerTool), so they are grouped for a moment
// before the diff is logged. The first settled list, once the page has
// registered its tools on load, is the baseline and logs nothing.

import { useEffect } from "react";
import { logToolChange } from "@/lib/agentLog";
import { diffTools } from "@/lib/agentTargets";
import { watchTools } from "./modelContext";

const SETTLE_MS = 150;

export function ToolChangeLog() {
  useEffect(() => {
    let baseline: string[] | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = watchTools((tools) => {
      const names = tools.map((tool) => tool.name);
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (baseline !== null) {
          const { added, removed } = diffTools(baseline, names);
          logToolChange(added, removed);
        }
        baseline = names;
      }, SETTLE_MS);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, []);
  return null;
}
