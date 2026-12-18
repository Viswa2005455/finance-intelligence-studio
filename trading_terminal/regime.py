"""Market-regime check: python -m trading_terminal.regime [SYMBOL...]
Regime of day t is known at the close of day t-1 (causal): bull = NIFTY 50 close > SMA100 and SMA100 rising vs 20 bars ago;
bear = close < SMA100 and SMA100 falling; sideways = otherwise. Volatility regime: 20-day realised vol above/below its sample median.
Fixed (not tuned) strategies are run per stock from bar 250, then equal-weighted by date and split by regime."""
import sys, os, statistics as st
from . import nse_client as n, indicators as ti
from .backtest import backtest
from .walkforward import signals, rsi_signals, rsi_trend_signals, breakout_signals, fmt

START = 250
STRATS = {"SMA 20/50": lambda c: signals(c, 20, 50), "RSI(14) 30/50": lambda c: rsi_signals(c, 14, 30, 50),
          "Breakout 50/20": lambda c: breakout_signals(c, 50, 20), "RSI 30/50 + SMA200": lambda c: rsi_trend_signals(c, 14, 30, 50, 200)}


def regimes(idx):
    c = [r["close"] for r in idx]; ma = ti.sma(c, 100); out, vol = {}, {}
    rets = [None] + [c[i] / c[i - 1] - 1 for i in range(1, len(c))]
    rv = [None if i < 20 else st.pstdev(rets[i - 19:i + 1]) for i in range(len(c))]
    med = st.median([v for v in rv if v is not None])
    for i, r in enumerate(idx):
        if ma[i] is None or i < 120: out[r["date"]] = None; continue
        up = ma[i] > ma[i - 20]
        out[r["date"]] = "bull" if c[i] > ma[i] and up else "bear" if c[i] < ma[i] and not up else "sideways"
        vol[r["date"]] = None if rv[i] is None else ("high-vol" if rv[i] > med else "low-vol")
    return out, vol


def daily_returns(rows, fn):
    o, c = [r["open"] for r in rows], [r["close"] for r in rows]
    if fn is None: return {rows[i]["date"]: c[i] / c[i - 1] - 1 for i in range(START + 1, len(c))}
    res = backtest(o[START:], c[START:], fn(c)[START:]); eq = res["equity"]
    return {rows[START + k]["date"]: eq[k] / eq[k - 1] - 1 for k in range(1, len(eq))}


def main(symbols):
    idx = n.index_history("NIFTY 50"); reg, vol = regimes(idx); dates = [r["date"] for r in idx]
    prev = {dates[i]: dates[i - 1] for i in range(1, len(dates))}
    series = {k: [] for k in list(STRATS) + ["Buy & hold"]}
    for sym in symbols:
        rows = n.adjusted_history(sym, chunks=10); print("loaded", sym, flush=True)
        for k, fn in STRATS.items(): series[k].append(daily_returns(rows, fn))
        series["Buy & hold"].append(daily_returns(rows, None))
    book = {}
    for k, lst in series.items():
        ds = sorted(set().union(*[set(d) for d in lst]))
        book[k] = {d: st.mean([x[d] for x in lst if d in x]) for d in ds}
    days = sorted(book["Buy & hold"])
    def table(label, m):
        cats = [c for c in ("bull", "sideways", "bear", "high-vol", "low-vol") if c in set(v for v in m.values() if v)]
        L = [f"| {label} | " + " | ".join(f"{c} (n={sum(1 for d in days if prev.get(d) and m.get(prev[d]) == c)})" for c in cats) + " |", "|---|" + "---|" * len(cats)]
        for k in book:
            cells = []
            for c in cats:
                r = [book[k][d] for d in days if prev.get(d) and m.get(prev[d]) == c and d in book[k]]
                cells.append(f"{100 * ((1 + st.mean(r)) ** 252 - 1):.1f}%" if r else "n/a")
            L.append(f"| {k} | " + " | ".join(cells) + " |")
        return L
    cur = max(d for d in reg if reg[d])
    L = ["# Market-regime check (HISTORICAL end-of-day, NSE Bhavcopy)", "",
         f"Regime from NIFTY 50 (close vs SMA100 and its 20-bar slope), known at the prior close. Strategies: fixed rules, equal-weight over {len(symbols)} stocks ({', '.join(symbols)}), costs + slippage, adjusted prices, from each stock's bar {START} ({days[0]} to {days[-1]}). "
         "Cells = average daily return annualised (compounded), for days in that regime. Small n means little confidence.", ""]
    L += table("Trend regime", reg) + [""] + table("Volatility regime", vol)
    L += ["", f"Latest regime ({cur}): **{reg[cur]}**, {vol.get(cur)}. NIFTY 50 close {next(r['close'] for r in idx if r['date'] == cur)}.", "",
          "Caveats: regime rules are my own simple definition; ~1.5 years and one market cycle, so each regime has a handful of episodes; annualising a few dozen days exaggerates; hand-picked stocks; price return; research only, not advice."]
    os.makedirs("trading_terminal/reports", exist_ok=True)
    open("trading_terminal/reports/regime.md", "w").write("\n".join(L) + "\n"); print("\n".join(L))


if __name__ == "__main__":
    main(sys.argv[1:] or ["RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "ITC", "SBIN", "LT", "BHARTIARTL"])
