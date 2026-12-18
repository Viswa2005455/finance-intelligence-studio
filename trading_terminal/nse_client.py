"""Minimal read-only client for NSE's official public MCP servers (no auth). Only tools/call on
whitelisted read-only tools. Data labels: live endpoint ~1-3 min delayed (per NSE); bhavcopy = end-of-day historical."""
from __future__ import annotations
import json, urllib.request

LIVE = "https://mcp.nseindia.in/cmmkt/mcp"
BHAV = "https://mcp.nseindia.in/bhavcopy/cm/mcp"
ALLOWED = {"cm_get_stock_quote", "cm_get_index_quote", "cm_get_data_status", "cm_get_live_indices", "get_stock_history",
           "get_index_history", "get_corporate_actions", "get_market_breadth", "get_volatility", "moving_average", "get_bulk_quote", "get_52_week_high_low"}
_H = {"content-type": "application/json", "accept": "application/json, text/event-stream"}


def _post(url, body, sid=None):
    h = dict(_H)
    if sid: h["mcp-session-id"] = sid
    import time, urllib.error
    for attempt in range(5):  # read-only calls, safe to retry on transient 429/5xx
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode(), h), timeout=40)
            break
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or attempt == 4: raise
            time.sleep(2 ** attempt)
    t = r.read().decode(errors="replace")
    for line in t.splitlines():
        if line.startswith("data:"): t = line[5:].strip(); break
    return json.loads(t) if t.strip() else {}, r.headers.get("mcp-session-id")


def call(url, tool, args):
    if tool not in ALLOWED: raise PermissionError(f"{tool} is not a whitelisted read-only tool")
    _, sid = _post(url, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-03-26", "capabilities": {}, "clientInfo": {"name": "terminal", "version": "1"}}})
    _post(url, {"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)
    res, _ = _post(url, {"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": tool, "arguments": args}}, sid)
    return json.loads(res["result"]["content"][0]["text"])


def history(symbol, months=3):
    """Daily OHLCV, oldest->newest. Label: HISTORICAL (end-of-day)."""
    d = call(BHAV, "get_stock_history", {"symbol": symbol, "months": months, "endDate": "today"})
    return sorted(d["data"], key=lambda r: r["date"])


def history_long(symbol, chunks=4):
    """Up to `chunks` x 3 months of daily bars, oldest->newest (HISTORICAL, end-of-day)."""
    rows, end = [], "today"
    for _ in range(chunks):
        d = call(BHAV, "get_stock_history", {"symbol": symbol, "months": 3, "endDate": end})
        if "data" not in d: break      # symbol did not exist (renamed/new listing): stop, keep what we have
        rows += d["data"]
        end = d.get("next_end_date")
        if not end: break
    return sorted({r["date"]: r for r in rows}.values(), key=lambda r: r["date"])


def apply_adjustments(rows, actions):
    """Back-adjust OHLC for splits/bonuses (adjustmentFactor != 1) using NSE's factors; dividends (factor 1) are NOT
    adjusted, so results are price-return, not total-return. Rows before an action's exDate are multiplied by its factor."""
    adj = [dict(r) for r in rows]
    for a in actions:
        f = a.get("adjustmentFactor", 1.0)
        if f and f != 1.0:
            for r in adj:
                if r["date"] < a["exDate"]:
                    for k in ("open", "high", "low", "close", "ltp", "prevClose"):
                        if k in r and r[k] is not None: r[k] = r[k] * f
    return adj


def adjusted_history(symbol, chunks=10):
    rows = history_long(symbol, chunks)
    acts = call(BHAV, "get_corporate_actions", {"symbol": symbol, "fromDate": rows[0]["date"], "toDate": rows[-1]["date"]})["actions"]
    return apply_adjustments(rows, acts)


def index_history(name="NIFTY 50", chunks=3):
    """Daily index OHLC oldest->newest (HISTORICAL end-of-day), up to chunks x 12 months."""
    rows, end = [], "today"
    for _ in range(chunks):
        d = call(BHAV, "get_index_history", {"indexName": name, "months": 12, "endDate": end})
        rows += d["data"]
        end = d.get("next_end_date")
        if not end: break
    return sorted({r["date"]: r for r in rows}.values(), key=lambda r: r["date"])
