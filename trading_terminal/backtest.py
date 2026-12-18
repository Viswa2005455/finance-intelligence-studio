"""Long-only, next-bar-open execution backtest (no look-ahead) through the paper broker's cost model."""
from __future__ import annotations
from .risk import CostModel
from . import metrics


def backtest(open_, close, signal, capital=1_000_000.0, costs=None):
    """signal[i] in {1 (hold long), 0 (flat)} computed from data up to bar i; executed at open of i+1."""
    costs, cash, qty, entry, eq, pnls = costs or CostModel(), capital, 0, 0.0, [capital], []
    for i in range(len(close) - 1):
        want = signal[i] == 1
        px = open_[i + 1]
        if want and qty == 0:
            f = costs.fill_price(px, "BUY"); qty = int(cash / (f * 1.002)); fee = costs.charges(f, qty, "BUY")
            cash -= f * qty + fee; entry = f * qty + fee
        elif not want and qty > 0:
            f = costs.fill_price(px, "SELL"); fee = costs.charges(f, qty, "SELL")
            cash += f * qty - fee; pnls.append(f * qty - fee - entry); qty = 0
        eq.append(cash + qty * close[i + 1])
    if qty > 0:  # mark-to-market close-out for stats
        pnls.append(qty * close[-1] - entry)
    rets = [eq[i] / eq[i - 1] - 1 for i in range(1, len(eq))]
    return {"equity": eq, "return_pct": 100 * (eq[-1] / capital - 1), "max_drawdown_pct": 100 * metrics.max_drawdown(eq),
            "sharpe": metrics.sharpe(rets), "sortino": metrics.sortino(rets), **metrics.trade_stats(pnls)}
