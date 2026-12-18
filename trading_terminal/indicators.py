"""Technical indicators on plain Python lists (no third-party deps). Inputs oldest->newest.
Unavailable values are None; nothing is padded or invented."""
from __future__ import annotations
from math import sqrt


def sma(x, n):
    return [None if i + 1 < n else sum(x[i + 1 - n:i + 1]) / n for i in range(len(x))]


def ema(x, n):
    out, k, prev = [None] * len(x), 2 / (n + 1), None
    for i, v in enumerate(x):
        if i + 1 == n:
            prev = sum(x[:n]) / n
        elif i + 1 > n:
            prev = v * k + prev * (1 - k)
        if i + 1 >= n:
            out[i] = prev
    return out


def _wilder(x, n):
    """Wilder smoothing; x must have no None. Seed = mean of first n."""
    out = [None] * len(x)
    if len(x) < n:
        return out
    prev = sum(x[:n]) / n
    out[n - 1] = prev
    for i in range(n, len(x)):
        prev = (prev * (n - 1) + x[i]) / n
        out[i] = prev
    return out


def rsi(close, n=14):
    out = [None] * len(close)
    if len(close) <= n:
        return out
    g = [max(close[i] - close[i - 1], 0) for i in range(1, len(close))]
    l = [max(close[i - 1] - close[i], 0) for i in range(1, len(close))]
    ag, al = _wilder(g, n), _wilder(l, n)
    for i in range(n - 1, len(g)):
        out[i + 1] = 100.0 if al[i] == 0 else 100 - 100 / (1 + ag[i] / al[i])
    return out


def macd(close, fast=12, slow=26, signal=9):
    ef, es = ema(close, fast), ema(close, slow)
    line = [None if a is None or b is None else a - b for a, b in zip(ef, es)]
    first = next((i for i, v in enumerate(line) if v is not None), None)
    sig = [None] * len(close)
    if first is not None:
        s = ema(line[first:], signal)
        sig[first:] = s
    hist = [None if a is None or b is None else a - b for a, b in zip(line, sig)]
    return line, sig, hist


def bollinger(close, n=20, k=2.0):
    mid, up, lo = sma(close, n), [None] * len(close), [None] * len(close)
    for i in range(n - 1, len(close)):
        w = close[i + 1 - n:i + 1]
        sd = sqrt(sum((v - mid[i]) ** 2 for v in w) / n)  # population sd (TradingView convention)
        up[i], lo[i] = mid[i] + k * sd, mid[i] - k * sd
    return lo, mid, up


def true_range(high, low, close):
    return [high[0] - low[0]] + [max(high[i] - low[i], abs(high[i] - close[i - 1]), abs(low[i] - close[i - 1])) for i in range(1, len(close))]


def atr(high, low, close, n=14):
    return _wilder(true_range(high, low, close), n)


def adx(high, low, close, n=14):
    """Returns (adx, +DI, -DI). First ADX appears at index 2n-1."""
    m = len(close)
    pdm, ndm = [0.0], [0.0]
    for i in range(1, m):
        up, dn = high[i] - high[i - 1], low[i - 1] - low[i]
        pdm.append(up if up > dn and up > 0 else 0.0)
        ndm.append(dn if dn > up and dn > 0 else 0.0)
    tr = true_range(high, low, close)
    str_, sp, sn = (_wilder(v[1:], n) for v in (tr, pdm, ndm))
    pdi, ndi, dx = [None] * m, [None] * m, []
    for j in range(len(str_)):
        if str_[j] is None:
            continue
        i = j + 1
        pdi[i], ndi[i] = 100 * sp[j] / str_[j], 100 * sn[j] / str_[j]
        s = pdi[i] + ndi[i]
        dx.append(0.0 if s == 0 else 100 * abs(pdi[i] - ndi[i]) / s)
    out = [None] * m
    a = _wilder(dx, n)
    start = next(i for i, v in enumerate(pdi) if v is not None) if dx else 0
    for k, v in enumerate(a):
        out[start + k] = v
    return out, pdi, ndi


def vwap(high, low, close, volume):
    """Cumulative VWAP over the supplied bars (pass one session's bars for intraday VWAP)."""
    pv = v = 0.0
    out = []
    for h, l, c, vol in zip(high, low, close, volume):
        pv += (h + l + c) / 3 * vol
        v += vol
        out.append(pv / v if v else None)
    return out


def obv(close, volume):
    out = [0.0]
    for i in range(1, len(close)):
        out.append(out[-1] + (volume[i] if close[i] > close[i - 1] else -volume[i] if close[i] < close[i - 1] else 0))
    return out


def fibonacci(high_price, low_price, uptrend=True):
    """Retracement levels of a swing. uptrend: retrace down from high toward low."""
    d = high_price - low_price
    r = (0, .236, .382, .5, .618, .786, 1)
    return {f"{x:g}": (high_price - d * x if uptrend else low_price + d * x) for x in r}


def support_resistance(high, low, window=5, tol=0.005):
    """Cluster swing highs/lows (fractal of `window` bars each side). Returns (supports, resistances) ascending."""
    piv_h = [high[i] for i in range(window, len(high) - window) if high[i] == max(high[i - window:i + window + 1])]
    piv_l = [low[i] for i in range(window, len(low) - window) if low[i] == min(low[i - window:i + window + 1])]

    def cluster(v):
        out = []
        for p in sorted(v):
            if out and abs(p - out[-1][-1]) / out[-1][-1] <= tol:
                out[-1].append(p)
            else:
                out.append([p])
        return [sum(c) / len(c) for c in out]
    return cluster(piv_l), cluster(piv_h)


def candle_patterns(o, h, l, c, i):
    """Basic single/double-candle patterns at index i (i>=1). Heuristic, not a signal on its own."""
    body, rng = abs(c[i] - o[i]), h[i] - l[i]
    if rng == 0:
        return []
    up_sh, lo_sh = h[i] - max(o[i], c[i]), min(o[i], c[i]) - l[i]
    out = []
    if body <= 0.1 * rng:
        out.append("doji")
    if lo_sh >= 2 * body and up_sh <= 0.3 * body + 1e-12 and body > 0:
        out.append("hammer" if c[i - 1] > c[i] else "hanging_man")
    if c[i - 1] < o[i - 1] and c[i] > o[i] and o[i] <= c[i - 1] and c[i] >= o[i - 1]:
        out.append("bullish_engulfing")
    if c[i - 1] > o[i - 1] and c[i] < o[i] and o[i] >= c[i - 1] and c[i] <= o[i - 1]:
        out.append("bearish_engulfing")
    return out


def market_breadth(advances, declines, unchanged=0):
    tot = advances + declines + unchanged
    return {"advances": advances, "declines": declines, "unchanged": unchanged,
            "ad_ratio": None if declines == 0 else advances / declines,
            "pct_advancing": None if tot == 0 else 100 * advances / tot}


def risk_reward(entry, stop, target):
    risk, reward = abs(entry - stop), abs(target - entry)
    if risk == 0:
        raise ValueError("entry equals stop")
    return reward / risk
