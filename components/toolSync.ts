// Tool-list sync. Some tools of a page are registered by React effects only
// while the state allows them (remove_from_cart needs a cart with items), so
// they appear or disappear a moment after the state changes. A tool that
// changes the state must not answer before that, or an agent that calls the
// next tool straight away finds a stale tool list.
//
// The page that owns those tools publishes the key of the state its
// registered tools match (`null` while they catch up). Pages without such
// tools (/ and /pedidos) leave `pageToolsMounted` false, so nothing waits there.
//
// Relative import on purpose: Vitest does not resolve the `@/` alias.
import { getState, type ShopState } from "../lib/shop";

const MAX_WAIT_MS = 2000;

let pageToolsMounted = false;
let publishedKey: string | null = null;
const waiters = new Set<() => void>();

const notify = () => waiters.forEach((waiter) => waiter());

/** Key of the inputs that decide which state-dependent tools exist. */
export function syncKey(cartIsEmpty: boolean, hasCoupon: boolean): string {
  return `${cartIsEmpty}|${hasCoupon}`;
}

/** The same key, read from the store. */
export function syncKeyOf(state: ShopState): string {
  return syncKey(state.cart.lines.length === 0, state.cart.coupon !== null);
}

/** Called by the component that registers the state-dependent tools, on mount (true) and unmount (false). */
export function setPageToolsMounted(mounted: boolean) {
  pageToolsMounted = mounted;
  publishedKey = null;
  notify();
}

/** Publishes the state key the registered tools match, or null while they catch up. */
export function publishToolSync(key: string | null) {
  publishedKey = key;
  notify();
}

/** Resolves `result` once the tool list matches the current state (or after 2 s, so a failed registration cannot hang a call). */
export function settled<T>(result: T): Promise<T> {
  const inSync = () => !pageToolsMounted || publishedKey === syncKeyOf(getState());
  if (inSync()) return Promise.resolve(result);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      waiters.delete(check);
      resolve(result);
    };
    const check = () => {
      if (inSync()) finish();
    };
    const timer = setTimeout(finish, MAX_WAIT_MS);
    waiters.add(check);
  });
}
