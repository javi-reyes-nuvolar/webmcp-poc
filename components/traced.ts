// Wraps a tool's `execute` so every call shows up in the agent panel's
// activity log (lib/agentLog.ts), including calls that are still waiting.
// Relative import on purpose: Vitest does not resolve the `@/` alias.
import { startCall } from "../lib/agentLog";

type Execute<I, R> = (input: I, options: { signal: AbortSignal }) => R | Promise<R>;

export function traced<I, R>(tool: string, execute: Execute<I, R>): (input: I, options: { signal: AbortSignal }) => Promise<R> {
  return async (input, options) => {
    const finish = startCall(tool, input);
    try {
      const result = await execute(input, options);
      finish({ ok: true, output: result });
      return result;
    } catch (error) {
      finish({ ok: false, output: error instanceof Error ? error.message : String(error) });
      throw error;
    }
  };
}
