// Newsletter subscriptions, kept in memory like the rest of the demo. The form
// that calls this is a declarative WebMCP tool (components/NewsletterForm.tsx).

import { ShopError } from "./errors";

export const TOPICS = ["novedades", "ofertas", "guias"] as const;
export type Topic = (typeof TOPICS)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const subscribers = new Map<string, Topic>();

export function subscribeNewsletter(
  emailInput: unknown,
  topicInput: unknown,
): { email: string; topic: Topic; subscribers: number } {
  const email = typeof emailInput === "string" ? emailInput.trim().toLowerCase() : "";
  if (!EMAIL.test(email)) throw new ShopError("`email` must be a valid email address.");
  if (!TOPICS.includes(topicInput as Topic)) throw new ShopError(`\`topic\` must be one of: ${TOPICS.join(", ")}.`);
  const topic = topicInput as Topic;
  subscribers.set(email, topic);
  return { email, topic, subscribers: subscribers.size };
}
