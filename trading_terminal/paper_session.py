"""Paper-trading session (virtual money only; no broker order path exists).
python -m trading_terminal.paper_session [--universe trading_terminal/data/nifty50.csv] [--capital 1000000] [--reset]
Each run: (1) marks open positions to the live NSE quote; (2) fills QUEUED orders only if a later trading day's OPEN price exists;
(3) checks stops/targets on that day's high/low (stop first); (4) from the latest end-of-day bars computes the fixed rule
(enter RSI(14)<30, exit RSI(14)>50), sizes with 1% risk and a 2xATR stop / 2R target, applies risk limits, and QUEUES orders for the next open.
State: trading_terminal/state/paper.json (git-ignored). Data labels: LIVE quote (~1-3 min delayed) vs HISTORICAL end-of-day."""
import sys, os, json, datetime
from . import nse_client as n, indicators as ti, risk
from .paper import PaperBroker
from .universe_fixed import load_symbols

STATE = "trading_terminal/state/paper.json"


def signals_for(rows):
    c, h, l = ([r[k] for r in rows] for k in ("close", "high", "low"))
    return {"date": rows[-1]["date"], "close": c[-1], "rsi": ti.rsi(c, 14)[-1], "atr": ti.atr(h, l, c, 14)[-1]}


def plan_orders(broker, sigs, pending, max_positions=5, risk_pct=0.01):
    """Pure planning step. sigs: {sym: signals_for(...)}. Returns (new_pending, notes)."""
    new, notes = [], []
    queued = {(o["side"], o["symbol"]) for o in pending}
    for sym, p in broker.positions.items():
        s = sigs.get(sym)
        if s and s["rsi"] is not None and s["rsi"] > 50 and ("SELL", sym) not in queued:
            new.append({"side": "SELL", "symbol": sym, "date": s["date"], "reason": f"RSI {s['rsi']:.1f} > 50"})
    slots = max_positions - len(broker.positions) - sum(1 for o in pending if o["side"] == "BUY")
    cands = sorted((s["rsi"], sym) for sym, s in sigs.items() if s["rsi"] is not None and s["rsi"] < 30 and sym not in broker.positions and ("BUY", sym) not in queued)
    equity = broker.equity({k: sigs[k]["close"] for k in broker.positions if k in sigs})
    for rsi, sym in cands:
        if slots <= 0: notes.append(f"{sym}: RSI {rsi:.1f} oversold but no free position slot"); continue
        s = sigs[sym]; stop = risk.stop_atr(s["close"], s["atr"])
        qty = risk.position_size(equity, risk_pct, s["close"], stop)
        if qty <= 0: notes.append(f"{sym}: size 0"); continue
        new.append({"side": "BUY", "symbol": sym, "date": s["date"], "qty": qty, "ref_close": s["close"], "stop": round(stop, 2),
                    "target": round(risk.target_from_rr(s["close"], stop, 2), 2), "reason": f"RSI {rsi:.1f} < 30"}); slots -= 1
    return new, notes


def quote_day(q): return q["latestTimestamp"][:10]


def main(argv):
    opt = lambda k, d: argv[argv.index(k) + 1] if k in argv else d
    uni, cap = opt("--universe", "trading_terminal/data/nifty50.csv"), float(opt("--capital", 1_000_000))
    if "--reset" in argv or not os.path.exists(STATE): broker, extra = PaperBroker(capital=cap), {"pending": [], "sessions": 0}
    else: broker, extra = PaperBroker.load(STATE)
    pending, log, now = extra.get("pending", []), [], datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    # 1-3: live quotes for held + queued symbols; fills and stops
    need = sorted(set(broker.positions) | {o["symbol"] for o in pending}); quotes = {}
    for sym in need:
        try: quotes[sym] = n.call(n.LIVE, "cm_get_stock_quote", {"symbol": sym})["stock"]
        except Exception as e: log.append(f"{sym}: live quote failed ({type(e).__name__}); not filled/marked")
    still = []
    for o in pending:
        q = quotes.get(o["symbol"])
        if q and quote_day(q) > o["date"]:
            if o["side"] == "BUY": ok = broker.buy(o["symbol"], o["qty"], q["openPrice"], o["stop"], o["target"], o["reason"], marks={k: v["lastTradedPrice"] for k, v in quotes.items()})
            else: ok = broker.sell(o["symbol"], q["openPrice"], o["reason"]); ok = ok is not False
            log.append(f"{o['side']} {o['symbol']} {'filled' if ok else 'REJECTED (see journal)'} at open {q['openPrice']} on {quote_day(q)}")
        else: still.append(o)
    bars = {s: (q["highPrice"], q["lowPrice"]) for s, q in quotes.items() if s in broker.positions}
    broker.check_stops(bars)
    # signals from latest end-of-day bars
    sigs, failed = {}, []
    for sym in load_symbols(uni):
        try: sigs[sym] = signals_for(n.adjusted_history(sym, chunks=3))
        except Exception as e: failed.append(f"{sym} ({type(e).__name__})")
    new, notes = plan_orders(broker, sigs, still)
    pending = still + new
    marks = {k: quotes[k]["lastTradedPrice"] for k in broker.positions if k in quotes}
    eq = broker.equity(marks); broker.peak = max(broker.peak, eq)
    extra = {"pending": pending, "sessions": extra.get("sessions", 0) + 1, "last_run": now}
    broker.save(STATE, extra)
    latest = max((s["date"] for s in sigs.values()), default="n/a")
    ix = None
    try: ix = n.call(n.LIVE, "cm_get_index_quote", {"indexName": "NIFTY 50"})["index"]
    except Exception: pass
    near = sorted((s["rsi"], k) for k, s in sigs.items() if s["rsi"] is not None)[:5]
    L = [f"# Paper session {extra['sessions']} ({now})", "", "VIRTUAL MONEY ONLY. Live order execution is disabled; nothing was sent to any broker.", "",
         f"- Data: signals from HISTORICAL end-of-day bars up to **{latest}** ({len(sigs)} stocks, {len(failed)} failed: {', '.join(failed) or 'none'}); marks from LIVE NSE quotes (~1-3 min delayed).",
         f"- NIFTY 50 [LIVE]: {ix['last']} ({ix['percChange']}%) at {ix['timeVal']}" if ix else "- NIFTY 50 live quote unavailable.",
         f"- Equity {eq:,.0f} | cash {broker.cash:,.0f} | open positions {len(broker.positions)} | queued orders {len(pending)} | peak {broker.peak:,.0f}", ""]
    if log: L += ["## Fills / events", ""] + [f"- {x}" for x in log] + [""]
    L += ["## Queued for next open", ""] + ([f"- {o['side']} {o['symbol']}" + (f" x{o['qty']} (ref close {o['ref_close']}, stop {o['stop']}, target {o['target']})" if o['side'] == 'BUY' else '') + f" - {o['reason']}" for o in pending] or ["- none (no stock meets the entry/exit rule)"])
    if notes: L += [""] + [f"- note: {x}" for x in notes]
    L += ["", "## Open positions", ""] + ([f"- {s}: {p.qty} @ {p.avg:.2f}, stop {p.stop}, target {p.target}, mark {marks.get(s, 'n/a')}" for s, p in broker.positions.items()] or ["- none"])
    L += ["", "Closest to oversold (RSI14): " + ", ".join(f"{k} {r:.1f}" for r, k in near), "",
          "Rule: enter RSI(14)<30, exit RSI(14)>50, 1% risk, 2xATR stop, 2R target, max 5 positions, max daily loss 2%, max drawdown 10%. Research only, not advice. Backtests did NOT show a reliable edge (docs/FINAL_STATUS.md)."]
    os.makedirs("trading_terminal/reports", exist_ok=True)
    open(f"trading_terminal/reports/paper_session_{latest}.md", "w").write("\n".join(L) + "\n"); print("\n".join(L))


if __name__ == "__main__":
    main(sys.argv[1:])
