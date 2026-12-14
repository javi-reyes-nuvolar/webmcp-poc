"use client";

// Makes the part of the page an agent just changed or read glow for a moment,
// so the audience of a demo sees each tool call land. Targets carry a
// `data-agent` key (see lib/agentTargets.ts).

import { useEffect } from "react";
import { onCallFinished } from "@/lib/agentLog";
import { highlightTargets } from "@/lib/agentTargets";

const GLOW_MS = 1600;
const CLASS = "agent-glow";

export function AgentHighlighter() {
  useEffect(() => {
    const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();
    const glow = (element: HTMLElement) => {
      clearTimeout(timers.get(element));
      element.classList.remove(CLASS);
      void element.offsetWidth; // restart the animation on a repeat call
      element.classList.add(CLASS);
      timers.set(
        element,
        setTimeout(() => element.classList.remove(CLASS), GLOW_MS),
      );
    };
    return onCallFinished((entry) => {
      for (const key of highlightTargets(entry.tool, entry.input)) {
        document
          .querySelectorAll<HTMLElement>(`[data-agent="${CSS.escape(key)}"]`)
          .forEach(glow);
      }
    });
  }, []);
  return null;
}
