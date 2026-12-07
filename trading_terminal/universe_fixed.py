"""Fixed-rule (no optimisation) RSI mean-reversion over a symbol universe.
python -m trading_terminal.universe_fixed trading_terminal/data/nifty50.csv [--out NAME]
CSV: NSE/niftyindices constituent file (column 'Symbol') or one symbol per line.
Rule (set before testing, never tuned): long when RSI(14) < 30, exit when RSI(14) > 50; signal at close, fill at next open;
costs + 5 bps slippage; bonus/split-adjusted prices; evaluated from bar 250 of each stock's history (same span as the walk-forward tests).
CAVEAT: current constituents only => survivorship bias (past members that were dropped are absent)."""
import sys, csv, os, time, statistics as st
from . import nse_client as n
from .walkforward import rsi_signals, summarise, fmt
from .backtest import backtest

START, MIN_BARS = 250, 350


def load_symbols(path):
    rows = list(csv.reader(open(path, encoding="utf-8-sig")))
    if rows and any(h.strip().lower() == "symbol" for h in rows[0]):
        i = [h.strip().lower() for h in rows[0]].index("symbol")
        syms = [r[i].strip().upper() for r in rows[1:] if len(r) > i and r[i].strip()]
    else:
        syms = [r[0].strip().upper() for r in rows if r and r[0].strip()]
    return [s for s in dict.fromkeys(syms) if not s.startswith("DUMMY")]


def evaluate(rows):
    o, c = [r["open"] for r in rows], [r["close"] for r in rows]
    sig = rsi_signals(c, 14, 30, 50)
    res = backtest(o[START:], c[START:], sig[START:])
    eq = res["equity"]
    s = summarise([eq[i] / eq[i - 1] - 1 for i in range(1, len(eq))])
    bh = summarise([c[i] / c[i - 1] - 1 for i in range(START + 1, len(c))])
    return {"ret": s["ret_pct"], "sharpe": s["sharpe"], "dd": s["max_dd_pct"], "bh": bh["ret_pct"], "bh_dd": bh["max_dd_pct"],
            "trades": res["trades"], "bars": len(c), "start": rows[START]["date"], "end": rows[-1]["date"]}


def main(path, name="nifty50_fixed_rsi"):
    syms, out, skipped = load_symbols(path), {}, []
    for k, sym in enumerate(syms, 1):
        try:
            rows = n.adjusted_history(sym, chunks=10)
            if len(rows) < MIN_BARS: skipped.append(f"{sym} (only {len(rows)} bars)"); continue
            out[sym] = evaluate(rows)
            print(f"[{k}/{len(syms)}] {sym} ret {out[sym]['ret']:.1f}% vs bh {out[sym]['bh']:.1f}% trades {out[sym]['trades']}", flush=True)
        except Exception as e:  # report, never invent
            skipped.append(f"{sym} ({type(e).__name__}: {str(e)[:60]})")
        time.sleep(0.3)
    if not out: raise SystemExit("no symbols evaluated")
    r = [v["ret"] for v in out.values()]; b = [v["bh"] for v in out.values()]
    sh = [v["sharpe"] for v in out.values() if v["sharpe"] is not None]
    L = ["# Fixed RSI(14) <30 / >50 mean-reversion over the universe (HISTORICAL end-of-day, NSE Bhavcopy)", "",
         f"Universe file: {os.path.basename(path)}; {len(out)} evaluated, {len(skipped)} skipped. Window per stock: from its bar {START} to {max(v['end'] for v in out.values())}. Costs + 5 bps slippage; adjusted for bonus/splits; price return only.", "",
         "| Symbol | Strategy ret % | Sharpe | Max DD % | Buy&hold ret % | Trades |", "|---|---|---|---|---|---|"]
    for s_, v in sorted(out.items(), key=lambda kv: kv[1]["ret"], reverse=True):
        L.append(f"| {s_} | {fmt(v['ret'])} | {fmt(v['sharpe'])} | {fmt(v['dd'])} | {fmt(v['bh'])} | {v['trades']} |")
    L += ["", f"**Pooled ({len(out)} stocks):** mean return {fmt(st.mean(r))}% (median {fmt(st.median(r))}%) vs buy&hold mean {fmt(st.mean(b))}% (median {fmt(st.median(b))}%); "
          f"positive in {sum(x > 0 for x in r)}/{len(r)}; beat buy&hold in {sum(x > y for x, y in zip(r, b))}/{len(r)}; mean Sharpe {fmt(st.mean(sh) if sh else None)}; total trades {sum(v['trades'] for v in out.values())}.", ""]
    if skipped: L += ["Skipped: " + "; ".join(skipped), ""]
    L += ["Caveats: survivorship bias (current constituents only); one market regime; fixed rule chosen before testing, but the universe and period are what they are; "
          "long-only in-cash periods flatter results in falling markets; no dividends; research only, not advice."]
    os.makedirs("trading_terminal/reports", exist_ok=True)
    open(f"trading_terminal/reports/{name}.md", "w").write("\n".join(L) + "\n")
    print("\n".join(L[-6:]))


if __name__ == "__main__":
    a = sys.argv[1:]
    main(a[0], a[a.index("--out") + 1] if "--out" in a else "nifty50_fixed_rsi")
