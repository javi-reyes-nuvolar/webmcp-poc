"use client";

// WebMCP adapter for the orders page (/pedidos). These tools exist only while
// that page is open: an agent on the shop page does not see them until it
// navigates here. Every `execute` delegates to lib/shop.ts.

import { useWebMCP } from "use-webmcp-tool";
import { traced } from "./traced";
import { getOrder, listOrders } from "@/lib/shop";
import { ORDER_LIST_SCHEMA, ORDER_SCHEMA, structured } from "./toolResult";

type Input = Record<string, unknown>;

export function OrderTools() {
  useWebMCP<Input>({
    name: "list_orders",
    description:
      "Lists the orders the user placed in this session, newest first, with ID, date, total, status and number of lines. Use get_order_status for the full order.",
    outputSchema: ORDER_LIST_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: traced("list_orders", () =>
      structured({
        orders: listOrders().map(({ orderId, createdAt, total, status, lines }) => ({
          orderId,
          createdAt,
          total,
          status,
          lineCount: lines.length,
        })),
      })),
  });

  useWebMCP<Input>({
    name: "get_order_status",
    description: "Returns one order with its lines, totals, coupon and current status.",
    inputSchema: {
      type: "object",
      properties: { orderId: { type: "string", description: "Order ID, e.g. DEMO-0001" } },
      required: ["orderId"],
    },
    outputSchema: ORDER_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: traced("get_order_status", (input) => structured(getOrder(input?.orderId))),
  });

  return null;
}
