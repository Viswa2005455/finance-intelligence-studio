"""Position sizing, costs and limits. Cost model approximates Indian equity delivery/intraday charges;
rates change - verify against your broker's current brokerage calculator before relying on them."""
from __future__ import annotations
from dataclasses import dataclass


@dataclass
class CostModel:
    brokerage_pct: float = 0.0003      # 0.03% per side (capped below)
    brokerage_cap: float = 20.0
    stt_buy_pct: float = 0.0           # intraday: sell side only
    stt_sell_pct: float = 0.00025      # intraday sell 0.025%
    exch_pct: float = 0.0000297        # NSE transaction charge
    sebi_pct: float = 0.000001
    stamp_buy_pct: float = 0.00003
    gst_pct: float = 0.18              # on brokerage + exch + sebi
    slippage_pct: float = 0.0005       # 5 bps adverse fill

    def fill_price(self, price, side):
        return price * (1 + self.slippage_pct) if side == "BUY" else price * (1 - self.slippage_pct)

    def charges(self, price, qty, side):
        t = price * qty
        br = min(t * self.brokerage_pct, self.brokerage_cap)
        ex, sb = t * self.exch_pct, t * self.sebi_pct
        stt = t * (self.stt_buy_pct if side == "BUY" else self.stt_sell_pct)
        stamp = t * self.stamp_buy_pct if side == "BUY" else 0.0
        return br + ex + sb + stt + stamp + self.gst_pct * (br + ex + sb)


def position_size(capital, risk_pct, entry, stop, max_position_pct=0.2):
    """Shares such that loss at stop ~= capital*risk_pct, capped by max_position_pct of capital."""
    per_share = abs(entry - stop)
    if per_share <= 0 or entry <= 0:
        raise ValueError("invalid entry/stop")
    qty = int(capital * risk_pct / per_share)
    return max(0, min(qty, int(capital * max_position_pct / entry)))


def stop_atr(entry, atr_value, mult=2.0, side="BUY"):
    return entry - mult * atr_value if side == "BUY" else entry + mult * atr_value


def target_from_rr(entry, stop, rr=2.0):
    return entry + rr * (entry - stop)


@dataclass
class RiskLimits:
    max_daily_loss_pct: float = 0.02
    max_drawdown_pct: float = 0.10
    max_open_positions: int = 5

    def breach(self, start_of_day_equity, equity, peak_equity, open_positions):
        if equity <= start_of_day_equity * (1 - self.max_daily_loss_pct):
            return "max daily loss reached"
        if equity <= peak_equity * (1 - self.max_drawdown_pct):
            return "max drawdown reached"
        if open_positions >= self.max_open_positions:
            return "max open positions reached"
        return None
