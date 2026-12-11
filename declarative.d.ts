// Types for the declarative WebMCP API, which webmcp-types 0.2.1 does not
// cover: form attributes that turn a <form> into a tool, and the SubmitEvent
// members Chrome adds. Source: the declarative API explainer
// (github.com/webmachinelearning/webmcp, declarative-api-explainer.md).
//
// This file must stay a module (the import below): as a plain script,
// `declare module "react"` would replace React's types instead of extending them.
import "react";

declare module "react" {
  interface FormHTMLAttributes<T> extends HTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
    /** Boolean attribute: write `toolautosubmit=""`, React drops unknown boolean attributes. */
    toolautosubmit?: string;
  }
  interface InputHTMLAttributes<T> extends HTMLAttributes<T> {
    toolparamdescription?: string;
  }
  interface SelectHTMLAttributes<T> extends HTMLAttributes<T> {
    toolparamdescription?: string;
  }
}

declare global {
  interface SubmitEvent {
    /** True when an agent submitted the form through its declarative tool. */
    readonly agentInvoked?: boolean;
    /** Sets the tool result. Call `preventDefault()` first. */
    respondWith?(result: Promise<unknown>): void;
  }
}
