"""Paper broker: virtual capital, costs, slippage, risk limits, JSON trade journal.
There is deliberately no code path to a real broker."""
from __future__ import annotations
import json, os
from dataclasses import dataclass, field, asdict
from .risk import CostModel, RiskLimits


@dataclass
class Position:
    symbol: str
    qty: int
    avg: float
    stop: float | None = None
    target: float | None = None
    entry_cost: float = 0.0


@dataclass
class PaperBroker:
    capital: float = 1_000_000.0
    costs: CostModel = field(default_factory=CostModel)
    limits: RiskLimits = field(default_factory=RiskLimits)
    cash: float = field(init=False)
    positions: dict = field(default_factory=dict)
    journal: list = field(default_factory=list)
    peak: float = field(init=False)
    day_start: float = field(init=False)
    live_execution_enabled: bool = False  # always False; there is no live path

    def __post_init__(self):
        self.cash = self.peak = self.day_start = self.capital

    def equity(self, marks=None):
        marks = marks or {}
        return self.cash + sum(p.qty * marks.get(s, p.avg) for s, p in self.positions.items())

    def new_day(self, marks=None):
        self.day_start = self.equity(marks)

    def buy(self, symbol, qty, price, stop=None, target=None, note="", marks=None):
        why = self.limits.breach(self.day_start, self.equity(marks), self.peak, len(self.positions))
        if why: return self._reject(symbol, "BUY", why)
        if symbol in self.positions: return self._reject(symbol, "BUY", "position exists")
        fill = self.costs.fill_price(price, "BUY"); fee = self.costs.charges(fill, qty, "BUY")
        if qty <= 0 or fill * qty + fee > self.cash: return self._reject(symbol, "BUY", "insufficient cash or qty")
        self.cash -= fill * qty + fee
        self.positions[symbol] = Position(symbol, qty, fill, stop, target, fee)
        self.journal.append({"type": "ENTRY", "symbol": symbol, "qty": qty, "price": fill, "fees": fee, "stop": stop, "target": target, "note": note})
        return True

    def sell(self, symbol, price, note="", marks=None):
        p = self.positions.get(symbol)
        if not p: return self._reject(symbol, "SELL", "no position")
        fill = self.costs.fill_price(price, "SELL"); fee = self.costs.charges(fill, p.qty, "SELL")
        self.cash += fill * p.qty - fee
        pnl = (fill - p.avg) * p.qty - fee - p.entry_cost
        del self.positions[symbol]
        self.journal.append({"type": "EXIT", "symbol": symbol, "qty": p.qty, "price": fill, "fees": fee, "pnl": pnl, "note": note})
        self.peak = max(self.peak, self.equity(marks))
        return pnl

    def check_stops(self, bars):
        """bars: {symbol: (high, low)}; stop checked before target (conservative)."""
        for s, p in list(self.positions.items()):
            if s not in bars: continue
            h, l = bars[s]
            if p.stop is not None and l <= p.stop: self.sell(s, p.stop, "stop hit")
            elif p.target is not None and h >= p.target: self.sell(s, p.target, "target hit")

    def _reject(self, symbol, side, why):
        self.journal.append({"type": "REJECTED", "symbol": symbol, "side": side, "reason": why})
        return False

    def save(self, path, extra=None):
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        json.dump({"capital": self.capital, "cash": self.cash, "peak": self.peak, "day_start": self.day_start,
                   "positions": {k: asdict(v) for k, v in self.positions.items()}, "journal": self.journal, "extra": extra or {}}, open(path, "w"), indent=1)

    @classmethod
    def load(cls, path):
        d = json.load(open(path))
        b = cls(capital=d["capital"])
        b.cash, b.peak, b.day_start, b.journal = d["cash"], d["peak"], d["day_start"], d["journal"]
        b.positions = {k: Position(**v) for k, v in d["positions"].items()}
        return b, d.get("extra", {})
