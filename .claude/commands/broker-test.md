---
description: Read-only connectivity and data test for the kite and upstox MCP servers
---
Read-only test. Do NOT place, modify or cancel any order or GTT, and do not call any tool that could.

For each of the kite and upstox MCP servers:
1. List every tool name. Mark any tool that can place, modify or cancel orders or GTTs (do not call them).
2. Using read-only tools only, fetch quotes for RELIANCE, TCS, HDFCBANK and NIFTY 50 on NSE (look up instrument keys first if needed).
3. Report the data timestamp and whether it is LIVE or DELAYED.
4. Compare the prices with nse-live (cm_get_stock_quote / cm_get_index_quote) and report differences.
5. Report any rate-limit or free/paid notes the tools state. If a tool errors, report the exact error; do not guess.

Finish with a table: server, connected?, tool count, order-capable tool names, data freshness, errors. Do not print tokens or account identifiers.
