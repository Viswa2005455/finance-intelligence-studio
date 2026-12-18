from __future__ import annotations
from math import sqrt


def _mean(x): return sum(x) / len(x)


def _sd(x):
    m = _mean(x)
    return sqrt(sum((v - m) ** 2 for v in x) / (len(x) - 1))


def sharpe(returns, rf_per_period=0.0, periods=252):
    ex = [r - rf_per_period for r in returns]
    if len(ex) < 2 or _sd(ex) == 0: return None
    return _mean(ex) / _sd(ex) * sqrt(periods)


def sortino(returns, rf_per_period=0.0, periods=252):
    ex = [r - rf_per_period for r in returns]
    if len(ex) < 2: return None
    dd = sqrt(sum(min(v, 0) ** 2 for v in ex) / len(ex))
    return None if dd == 0 else _mean(ex) / dd * sqrt(periods)


def max_drawdown(equity):
    peak, mdd = equity[0], 0.0
    for v in equity:
        peak = max(peak, v)
        mdd = max(mdd, (peak - v) / peak)
    return mdd


def trade_stats(pnls):
    wins, losses = [p for p in pnls if p > 0], [p for p in pnls if p < 0]
    gl = -sum(losses)
    return {"trades": len(pnls), "win_rate": len(wins) / len(pnls) if pnls else None,
            "profit_factor": (sum(wins) / gl if gl else None), "net_pnl": sum(pnls),
            "avg_win": _mean(wins) if wins else None, "avg_loss": _mean(losses) if losses else None}
