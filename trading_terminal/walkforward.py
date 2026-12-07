"""Walk-forward test of an SMA(fast/slow) crossover: python -m trading_terminal.walkforward [SYMBOL...]
For each window: pick (fast, slow) on the TRAIN bars only, then trade that choice on the next unseen TEST bars.
Signals are causal (use data up to bar i, fill at open of i+1); costs + slippage via the paper cost model.
HISTORICAL end-of-day data (NSE Bhavcopy MCP). Research only."""
from __future__ import annotations
import sys, os, itertools
from . import indicators as ti, metrics
from .backtest import backtest

GRID = [(f, s) for f, s in itertools.product((5, 10, 20), (30, 50, 100)) if f < s]


def signals(close, f, s):
    a, b = ti.sma(close, f), ti.sma(close, s)
    return [1 if (x is not None and y is not None and x > y) else 0 for x, y in zip(a, b)]


def _score(res):
    """Train-window objective: Sharpe (None -> -inf so undefined never wins)."""
    return res["sharpe"] if res["sharpe"] is not None else float("-inf")


def walk_forward(open_, close, train=250, test=60, grid=GRID):
    """Returns dict with OOS daily returns, per-window picks, IS/OOS Sharpe. Raises if too little data."""
    n = len(close)
    if n < train + test:
        raise ValueError(f"need >= {train + test} bars, have {n}")
    sigs = {p: signals(close, *p) for p in grid}  # causal, computed once on the full series
    oos, wins, start = [], [], train
    while start + test <= n:
        tr = slice(start - train, start)
        best = max(grid, key=lambda p: _score(backtest(open_[tr], close[tr], sigs[p][tr])))
        is_res = backtest(open_[tr], close[tr], sigs[best][tr])
        te = slice(start, start + test)
        res = backtest(open_[te], close[te], sigs[best][te])
        eq = res["equity"]
        oos += [eq[i] / eq[i - 1] - 1 for i in range(1, len(eq))]
        wins.append({"start": start, "pick": best, "is_sharpe": is_res["sharpe"], "oos_sharpe": res["sharpe"],
                     "oos_ret": res["return_pct"], "trades": res["trades"]})
        start += test
    return {"oos_returns": oos, "windows": wins, "first_oos_bar": train, "n_oos_bars": len(oos) + len(wins)}


def summarise(oos_returns):
    eq = [1.0]
    for r in oos_returns: eq.append(eq[-1] * (1 + r))
    return {"ret_pct": 100 * (eq[-1] - 1), "sharpe": metrics.sharpe(oos_returns), "sortino": metrics.sortino(oos_returns),
            "max_dd_pct": 100 * metrics.max_drawdown(eq)}


def fmt(v, d=2): return "n/a" if v is None else f"{v:.{d}f}"


def main(symbols):
    from . import nse_client as n
    lines = ["# Walk-forward results (HISTORICAL end-of-day, NSE Bhavcopy)", "",
             f"Grid fast in (5,10,20) x slow in (30,50,100); train 250 bars, test 60, rolling. Objective: train Sharpe. Prices adjusted for bonus/splits. Costs + 5 bps slippage; each test window starts flat.", ""]
    for sym in symbols:
        rows = n.adjusted_history(sym, chunks=10)
        o, c = [r["open"] for r in rows], [r["close"] for r in rows]
        wf = walk_forward(o, c)
        s = summarise(wf["oos_returns"])
        a = wf["first_oos_bar"]
        bh_ret = [c[i] / c[i - 1] - 1 for i in range(a + 1, a + 1 + len(wf["oos_returns"]))]
        bh = summarise(bh_ret)
        fixed = backtest(o[a - 100:], c[a - 100:], signals(c, 20, 50)[a - 100:])  # fixed 20/50 for comparison (100-bar warm-up included)
        fr = [fixed["equity"][i] / fixed["equity"][i - 1] - 1 for i in range(1, len(fixed["equity"]))][100:]
        fx = summarise(fr)
        ins = [w["is_sharpe"] for w in wf["windows"] if w["is_sharpe"] is not None]
        oo = [w["oos_sharpe"] for w in wf["windows"] if w["oos_sharpe"] is not None]
        lines += [f"## {sym}: {len(rows)} bars {rows[0]['date']}..{rows[-1]['date']}; OOS from {rows[a]['date']} ({len(wf['windows'])} windows)", "",
                  "| Strategy | OOS return % | Sharpe | Sortino | Max DD % |", "|---|---|---|---|---|",
                  f"| Walk-forward (re-optimised) | {fmt(s['ret_pct'])} | {fmt(s['sharpe'])} | {fmt(s['sortino'])} | {fmt(s['max_dd_pct'])} |",
                  f"| Fixed 20/50 | {fmt(fx['ret_pct'])} | {fmt(fx['sharpe'])} | {fmt(fx['sortino'])} | {fmt(fx['max_dd_pct'])} |",
                  f"| Buy & hold | {fmt(bh['ret_pct'])} | {fmt(bh['sharpe'])} | {fmt(bh['sortino'])} | {fmt(bh['max_dd_pct'])} |", "",
                  f"Mean train Sharpe {fmt(sum(ins)/len(ins) if ins else None)} vs mean test Sharpe {fmt(sum(oo)/len(oo) if oo else None)}. "
                  f"Picks: {', '.join(str(w['pick']) for w in wf['windows'])}; trades per window: {', '.join(str(w['trades']) for w in wf['windows'])}.", ""]
    lines += ["Caveats: few windows and few trades, so results are statistically weak; one market regime; prices back-adjusted for splits/bonuses using NSE factors but dividends are not added (price return); research only, not advice."]
    os.makedirs("trading_terminal/reports", exist_ok=True)
    open("trading_terminal/reports/walkforward.md", "w").write("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main(sys.argv[1:] or ["RELIANCE", "TCS", "HDFCBANK"])
