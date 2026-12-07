"""python -m trading_terminal.run_report SYMBOL... -> reports/performance.html
SMA(20/50) crossover, long-only, next-bar-open fills, costs+slippage; paper-broker run with ATR stops and 1% risk sizing.
Research only. Data: HISTORICAL end-of-day from NSE Bhavcopy MCP."""
import sys, os, html, datetime
from . import nse_client as n, indicators as ti, risk, metrics
from .backtest import backtest
from .paper import PaperBroker


def paper_run(rows):
    o, h, l, c = ([r[k] for r in rows] for k in ("open", "high", "low", "close"))
    f, s, a = ti.sma(c, 20), ti.sma(c, 50), ti.atr(h, l, c)
    b, curve = PaperBroker(capital=1_000_000), []
    for i in range(51, len(c) - 1):
        b.new_day({k: c[i - 1] for k in b.positions})
        sym = rows[i]["symbol"]
        if sym in b.positions:
            b.check_stops({sym: (h[i], l[i])})
        if sym in b.positions and f[i] < s[i]:
            b.sell(sym, o[i + 1], "trend exit")
        elif sym not in b.positions and f[i] > s[i] and f[i - 1] <= s[i - 1]:
            px = o[i + 1]; stop = risk.stop_atr(px, a[i]); q = risk.position_size(b.cash, 0.01, px, stop)
            if q: b.buy(sym, q, px, stop, risk.target_from_rr(px, stop, 2), "SMA20>SMA50 cross")
        curve.append(b.equity({sym: c[i]}))
    pnls = [j["pnl"] for j in b.journal if j["type"] == "EXIT"]
    return b, curve, metrics.trade_stats(pnls)


def fmt(v, d=2): return "n/a" if v is None else f"{v:.{d}f}"


def main(symbols):
    rows_html, notes = [], []
    for sym in symbols:
        rows = n.history_long(sym)
        c, o = [r["close"] for r in rows], [r["open"] for r in rows]
        sig = [1 if (a and b and a > b) else 0 for a, b in zip(ti.sma(c, 20), ti.sma(c, 50))]
        bt = backtest(o, c, sig)
        bh = 100 * (c[-1] / o[0] - 1)
        pb, curve, ps = paper_run(rows)
        pret = 100 * (pb.equity({sym: c[-1]}) / pb.capital - 1)
        rows_html.append(f"<tr><td>{sym}</td><td>{rows[0]['date']}..{rows[-1]['date']} ({len(rows)})</td><td>{fmt(bh)}%</td>"
                         f"<td>{fmt(bt['return_pct'])}%</td><td>{bt['trades']}</td><td>{fmt(bt['win_rate'] and 100*bt['win_rate'],0)}</td>"
                         f"<td>{fmt(bt['profit_factor'])}</td><td>{fmt(bt['sharpe'])}</td><td>{fmt(bt['sortino'])}</td><td>{fmt(bt['max_drawdown_pct'])}%</td>"
                         f"<td>{fmt(pret)}%</td><td>{ps['trades']}</td><td>{fmt(ps['profit_factor'])}</td></tr>")
        if len(rows) < 150: notes.append(f"{sym}: only {len(rows)} bars; statistics are not meaningful.")
    ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    out = f"""<!doctype html><meta charset=utf-8><title>Strategy performance</title>
<style>body{{font:14px system-ui;margin:24px}}table{{border-collapse:collapse}}td,th{{border:1px solid #ccc;padding:4px 8px;text-align:right}}th{{background:#eef}}</style>
<h2>SMA 20/50 crossover - research backtest</h2>
<p><b>Data: HISTORICAL end-of-day</b> (NSE Bhavcopy MCP), generated {ts}. Long-only, signal at close, fill at next open, brokerage/STT/GST/stamp + 5 bps slippage, Rs 10 lakh virtual capital. Backtest = all-in; paper run = 1% risk, 2xATR stop, 2R target, risk limits. No out-of-sample split; Sharpe/Sortino use daily returns, rf=0. Few trades means low statistical confidence. Past performance does not predict future results. Not investment advice.</p>
<table><tr><th>Symbol<th>Period (bars)<th>Buy&amp;hold<th>Backtest ret<th>Trades<th>Win %<th>PF<th>Sharpe<th>Sortino<th>Max DD<th>Paper ret<th>Paper trades<th>Paper PF</tr>{''.join(rows_html)}</table>
<p>{html.escape(' '.join(notes))}</p>"""
    os.makedirs("trading_terminal/reports", exist_ok=True)
    open("trading_terminal/reports/performance.html", "w").write(out)
    print("wrote trading_terminal/reports/performance.html")
    for r in rows_html: print(r.replace("<td>", " | ").replace("</td>", "").replace("<tr>", "").replace("</tr>", ""))


if __name__ == "__main__":
    main(sys.argv[1:] or ["RELIANCE", "TCS", "HDFCBANK"])
