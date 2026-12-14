# Cart page — design

Approved 2026-12-14. Small change.

## Intent

The cart lives at the bottom of the shop page and is reached through `/#carrito`. Hash navigation is fragile: switching language scrolls to the top and the cart is out of view, and an agent has no `open_page` target for it. A separate `/carrito` page gives the cart its own URL and makes the "tools depend on the page" story of the talks clearer: cart tools appear only on the cart page.

## Goals

- New route `/carrito` with the cart: lines, coupon form, totals, the agent checkout confirmation (focus on "Rechazar"), and the "order placed" message.
- Empty cart shows a "Volver a la tienda" link.
- `ShopTools` (`remove_from_cart`, `clear_cart`, `apply_coupon`, `remove_coupon`, `checkout`) mounts on `/carrito` instead of `/`. Tool sync logic unchanged.
- `get_cart` and `add_to_cart` stay global.
- The shop page keeps the catalog (full width), product dialog and newsletter; no `#carrito`.
- `open_page` accepts `cart` → `/carrito`.
- Header: new nav link "Carrito"; the cart pill and the pending-checkout banner link to `/carrito`; the banner shows on every page except `/carrito`.
- Highlights: cart tools highlight `cart` (header pill everywhere, cart block on `/carrito`); `open_page('cart')` highlights `nav:/carrito`.
- ES/EN messages, tests (`pages`, `agentTargets`), README (tools-per-page table, pages, demo prompts).

## Non-goals

- No mini-cart or drawer on the shop page.
- No change to `lib/shop.ts` behaviour or to coupon rules.

## Approaches

1. **Separate `/carrito` page** (picked): own URL, cart tools tied to it, visible tool-list changes on navigation.
2. Side drawer: no URL, tools would not change with it.
3. Keep the in-page cart and add a page as well: the cart shown twice, two places for the confirmation prompt.

## Left to the builder

Layout of the cart page (reuse `.cart` styles without `position: sticky`, a page width like `.ordersPage`), wording of new strings.
