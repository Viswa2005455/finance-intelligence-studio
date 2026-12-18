"""Read-only live smoke test: python -m trading_terminal.smoke_live
Labels: LIVE(~1-3 min delayed) from cmmkt; HISTORICAL end-of-day from bhavcopy."""
import json
from . import nse_client as n, indicators as ti

for sym in ("RELIANCE", "TCS", "HDFCBANK"):
    q = n.call(n.LIVE, "cm_get_stock_quote", {"symbol": sym})["stock"]
    rows = n.history(sym, 3)
    c, h, l = ([r[k] for r in rows] for k in ("close", "high", "low"))
    mine = ti.sma(c, 20)[-1]
    ref = n.call(n.BHAV, "moving_average", {"symbol": sym, "days": 20})
    print(f"\n{sym}  [LIVE] ltp={q['lastTradedPrice']} ({q['perChange']}%) at {q['latestTimestamp']} IST")
    print(f"  [HISTORICAL] {len(rows)} bars {rows[0]['date']}..{rows[-1]['date']}  last close {c[-1]}")
    print(f"  SMA20 mine={mine:.2f}  NSE tool: {json.dumps(ref)[:160]}")
    print(f"  RSI14={ti.rsi(c)[-1]:.1f}  ATR14={ti.atr(h,l,c)[-1]:.2f}  ADX14={ti.adx(h,l,c)[0][-1]}")
ix = n.call(n.LIVE, "cm_get_index_quote", {"indexName": "NIFTY 50"})["index"]
print(f"\nNIFTY 50 [LIVE] {ix['last']} ({ix['percChange']}%) {ix['timeVal']}")
