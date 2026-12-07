"""Full-universe study: python -m trading_terminal.nifty50_study trading_terminal/data/nifty50.csv
Four FIXED rules (not tuned) per stock from its bar 250, bonus/split-adjusted prices, costs + slippage, then pooled stats,
equal-weight portfolio stats and a NIFTY 50 trend-regime split. Per-stock data are cached under trading_terminal/state/ (git-ignored).
CAVEAT: today's constituents only (survivorship bias)."""
import sys, os, json, time, statistics as st
from . import nse_client as n, metrics
from .backtest import backtest
from .regime import regimes, STRATS
from .universe_fixed import load_symbols
from .walkforward import fmt

START, MIN_BARS, CACHE = 250, 600, "trading_terminal/state/hist"


def load(sym):
    os.makedirs(CACHE, exist_ok=True); p = f"{CACHE}/{sym.replace('&', '_')}.json"
    if os.path.exists(p): return json.load(open(p))
    rows = n.adjusted_history(sym, chunks=10); json.dump(rows, open(p, "w")); time.sleep(0.3); return rows


def run_stock(rows):
    o, c, d = [r["open"] for r in rows], [r["close"] for r in rows], [r["date"] for r in rows]
    out = {}
    for k, fn in STRATS.items():
        res = backtest(o[START:], c[START:], fn(c)[START:]); eq = res["equity"]
        rets = {d[START + i]: eq[i] / eq[i - 1] - 1 for i in range(1, len(eq))}
        out[k] = {"ret": res["return_pct"], "sharpe": res["sharpe"], "dd": res["max_drawdown_pct"], "trades": res["trades"], "series": rets}
    bh = {d[i]: c[i] / c[i - 1] - 1 for i in range(START + 1, len(c))}
    out["Buy & hold"] = {"ret": 100 * (c[-1] / c[START] - 1), "sharpe": metrics.sharpe(list(bh.values())), "dd": 100 * metrics.max_drawdown(c[START:]), "trades": 0, "series": bh}
    return out


def main(path):
    syms, res, skipped = load_symbols(path), {}, []
    for k, s in enumerate(syms, 1):
        try:
            rows = load(s)
            if len(rows) < MIN_BARS: skipped.append(f"{s} ({len(rows)} bars)"); continue
            res[s] = run_stock(rows); print(f"[{k}/{len(syms)}] {s} ok", flush=True)
        except Exception as e:
            skipped.append(f"{s} ({type(e).__name__}: {str(e)[:50]})"); print(f"[{k}/{len(syms)}] {s} FAILED {type(e).__name__}: {e}", flush=True)
    if not res: raise SystemExit("no stock evaluated: " + "; ".join(skipped[:5]))
    names = list(STRATS) + ["Buy & hold"]
    idx = n.index_history("NIFTY 50"); reg, vol = regimes(idx); dts = [r["date"] for r in idx]; prev = {dts[i]: dts[i - 1] for i in range(1, len(dts))}
    book = {}
    for k in names:
        lst = [r[k]["series"] for r in res.values()]; ds = sorted(set().union(*lst))
        book[k] = {d: st.mean([x[d] for x in lst if d in x]) for d in ds}
    days = sorted(book["Buy & hold"])
    L = ["# Nifty 50 universe study (HISTORICAL end-of-day, NSE Bhavcopy)", "",
         f"Universe: official NSE Nifty 50 constituent file (user-supplied), {len(res)} evaluated, {len(skipped)} skipped: {', '.join(skipped) or 'none'}. Fixed rules (never tuned): SMA 20/50, RSI(14) 30/50, Breakout 50/20, RSI 30/50 + SMA200. "
         f"Each stock from its bar {START} to the latest bar ({days[0]}..{days[-1]}); costs + 5 bps slippage; bonus/split-adjusted; price return only.", "",
         "## Per-stock return % (strategy vs buy & hold)", "", "| Symbol | " + " | ".join(names) + " |", "|---|" + "---|" * len(names)]
    for s, r in sorted(res.items(), key=lambda kv: kv[1]["Buy & hold"]["ret"], reverse=True):
        L.append(f"| {s} | " + " | ".join(fmt(r[k]["ret"], 1) for k in names) + " |")
    L += ["", "## Pooled across stocks", "", "| Strategy | Mean ret % | Median ret % | Positive | Beat buy&hold | Mean Sharpe | Trades | EW-portfolio ret % | EW Sharpe | EW max DD % |", "|---|---|---|---|---|---|---|---|---|---|"]
    for k in names:
        r = [v[k]["ret"] for v in res.values()]; b = [v["Buy & hold"]["ret"] for v in res.values()]
        sh = [v[k]["sharpe"] for v in res.values() if v[k]["sharpe"] is not None]
        ser = [book[k][d] for d in days]; eq = [1.0]
        for x in ser: eq.append(eq[-1] * (1 + x))
        L.append(f"| {k} | {fmt(st.mean(r))} | {fmt(st.median(r))} | {sum(x > 0 for x in r)}/{len(r)} | {'-' if k == 'Buy & hold' else str(sum(x > y for x, y in zip(r, b))) + '/' + str(len(r))} | "
                 f"{fmt(st.mean(sh) if sh else None)} | {sum(v[k]['trades'] for v in res.values())} | {fmt(100 * (eq[-1] - 1))} | {fmt(metrics.sharpe(ser))} | {fmt(100 * metrics.max_drawdown(eq))} |")
    nif = [r for r in idx if r["date"] >= days[0]]
    L += ["", f"NIFTY 50 index over the same span: {fmt(100 * (nif[-1]['close'] / nif[0]['close'] - 1))}% (price index).", "", "## By NIFTY 50 trend regime (annualised average daily return of the equal-weight book)", ""]
    cats = ["bull", "sideways", "bear"]
    L += ["| Strategy | " + " | ".join(f"{c} (n={sum(1 for d in days if prev.get(d) and reg.get(prev[d]) == c)})" for c in cats) + " |", "|---|---|---|---|"]
    for k in names:
        cells = []
        for c in cats:
            r = [book[k][d] for d in days if prev.get(d) and reg.get(prev[d]) == c]
            cells.append(f"{100 * ((1 + st.mean(r)) ** 252 - 1):.1f}%" if r else "n/a")
        L.append(f"| {k} | " + " | ".join(cells) + " |")
    L += ["", "Caveats: survivorship bias (today's 50 only; stocks dropped from the index are absent); one market cycle (~1.5 years); fixed rules but the period is what it is; long-only cash periods flatter results in falling markets; "
          "regime label lags; price return only; research only, not advice."]
    os.makedirs("trading_terminal/reports", exist_ok=True)
    open("trading_terminal/reports/nifty50_study.md", "w").write("\n".join(L) + "\n"); print("DONE")


if __name__ == "__main__":
    main(sys.argv[1])
