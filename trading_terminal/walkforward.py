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


def rsi_signals(close, n, entry, exit_):
    """Long when RSI(n) < entry, stay long until RSI(n) > exit_. Causal (bar i uses data up to i)."""
    r, out, pos = ti.rsi(close, n), [], 0
    for v in r:
        if v is not None:
            if pos == 0 and v < entry: pos = 1
            elif pos == 1 and v > exit_: pos = 0
        out.append(pos)
    return out


def breakout_signals(close, n, m):
    """Long when close > highest close of the previous n bars; exit when close < lowest close of the previous m bars.
    Windows exclude the current bar. Causal."""
    out, pos = [], 0
    for i, v in enumerate(close):
        if i >= max(n, m):
            if pos == 0 and v > max(close[i - n:i]): pos = 1
            elif pos == 1 and v < min(close[i - m:i]): pos = 0
        out.append(pos)
    return out


def rsi_trend_signals(close, n, entry, exit_, trend):
    """RSI mean-reversion that only ENTERS while close > SMA(trend); exits when RSI > exit_. Causal."""
    r, ma, out, pos = ti.rsi(close, n), ti.sma(close, trend), [], 0
    for v, m, c in zip(r, ma, close):
        if v is not None:
            if pos == 0 and v < entry and m is not None and c > m: pos = 1
            elif pos == 1 and v > exit_: pos = 0
        out.append(pos)
    return out


RSIT_GRID = [(n, e, x, t) for n, e, x, t in itertools.product((5, 14), (20, 30), (50, 60), (100, 200))]
BRK_GRID = [(n, m) for n, m in itertools.product((20, 50, 100), (10, 20, 50)) if m <= n]
RSI_GRID = [(n, e, x) for n, e, x in itertools.product((2, 5, 14), (20, 30), (50, 60))]
STRATS = {"sma": (signals, GRID, (20, 50), "SMA crossover fast x slow"),
          "brk": (breakout_signals, BRK_GRID, (50, 20), "Donchian breakout (entry lookback N, exit lookback M)"),
          "rsit": (rsi_trend_signals, RSIT_GRID, (14, 30, 50, 200), "RSI mean-reversion + SMA trend filter (period, entry<, exit>, trend SMA)"),
          "rsi": (rsi_signals, RSI_GRID, (14, 30, 50), "RSI mean-reversion (period, entry<, exit>)")}


def _score(res):
    """Train-window objective: Sharpe (None -> -inf so undefined never wins)."""
    return res["sharpe"] if res["sharpe"] is not None else float("-inf")


def walk_forward(open_, close, train=250, test=60, grid=GRID, sigfn=signals):
    """Returns dict with OOS daily returns, per-window picks, IS/OOS Sharpe. Raises if too little data."""
    n = len(close)
    if n < train + test:
        raise ValueError(f"need >= {train + test} bars, have {n}")
    sigs = {p: sigfn(close, *p) for p in grid}  # causal, computed once on the full series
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


def main(strategy, symbols):
    from . import nse_client as n
    sigfn, grid, default, label = STRATS[strategy]
    lines = [f"# Walk-forward: {label} (HISTORICAL end-of-day, NSE Bhavcopy)", "",
             f"Grid {len(grid)} combos; train 250 bars, test 60, rolling; objective: train Sharpe; prices adjusted for bonus/splits; costs + 5 bps slippage; each test window starts flat; fixed comparison params {default}.", "",
             "| Symbol | Walk-fwd ret % | Sharpe | Max DD % | Fixed ret % | Fixed Sharpe | Buy&hold ret % | Train Sharpe | Test Sharpe | Trades |", "|---|---|---|---|---|---|---|---|---|---|"]
    pooled = []
    for sym in symbols:
        rows = n.adjusted_history(sym, chunks=10)
        o, c = [r["open"] for r in rows], [r["close"] for r in rows]
        wf = walk_forward(o, c, grid=grid, sigfn=sigfn)
        s_ = summarise(wf["oos_returns"]); a = wf["first_oos_bar"]; m = len(wf["oos_returns"])
        bh = summarise([c[i] / c[i - 1] - 1 for i in range(a + 1, a + 1 + m)])
        w0 = a - 100
        fixed = backtest(o[w0:], c[w0:], sigfn(c, *default)[w0:])
        fx = summarise([fixed["equity"][i] / fixed["equity"][i - 1] - 1 for i in range(1, len(fixed["equity"]))][100:])
        ins = [w["is_sharpe"] for w in wf["windows"] if w["is_sharpe"] is not None]
        oo = [w["oos_sharpe"] for w in wf["windows"] if w["oos_sharpe"] is not None]
        tr = sum(w["trades"] for w in wf["windows"])
        pooled.append((s_["ret_pct"], s_["sharpe"], bh["ret_pct"], sum(oo) / len(oo) if oo else None, sum(ins) / len(ins) if ins else None, tr))
        lines.append(f"| {sym} | {fmt(s_['ret_pct'])} | {fmt(s_['sharpe'])} | {fmt(s_['max_dd_pct'])} | {fmt(fx['ret_pct'])} | {fmt(fx['sharpe'])} | {fmt(bh['ret_pct'])} | {fmt(pooled[-1][4])} | {fmt(pooled[-1][3])} | {tr} |")
        print(lines[-1], flush=True)
    ok = [p for p in pooled if p[1] is not None]
    lines += ["", f"Pooled over {len(pooled)} stocks: mean OOS return {fmt(sum(p[0] for p in pooled)/len(pooled))}% vs buy&hold {fmt(sum(p[2] for p in pooled)/len(pooled))}%; "
              f"mean OOS Sharpe {fmt(sum(p[1] for p in ok)/len(ok) if ok else None)}; total OOS trades {sum(p[5] for p in pooled)}; stocks with positive OOS return: {sum(1 for p in pooled if p[0] > 0)}/{len(pooled)}.", "",
              "Caveats: 6 windows per stock over ~1.5 years of one market regime; stocks are large caps chosen by me (survivorship/selection bias); price return only (no dividends); research only, not advice."]
    os.makedirs("trading_terminal/reports", exist_ok=True)
    open(f"trading_terminal/reports/walkforward_{strategy}.md", "w").write("\n".join(lines) + "\n")
    print("\n".join(lines[-4:]))


if __name__ == "__main__":
    a = sys.argv[1:]
    strat = a[0] if a and a[0] in STRATS else "sma"
    syms = [x for x in a if x not in STRATS] or ["RELIANCE", "TCS", "HDFCBANK"]
    main(strat, syms)
