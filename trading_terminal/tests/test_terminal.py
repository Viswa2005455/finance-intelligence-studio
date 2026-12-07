import pytest
from trading_terminal import indicators as ti, risk, metrics, nse_client
from trading_terminal.paper import PaperBroker
from trading_terminal.backtest import backtest

C = [44.34,44.09,44.15,43.61,44.33,44.83,45.10,45.42,45.84,46.08,45.89,46.03,45.61,46.28,46.28,46.00,46.03,46.41,46.22,45.64,46.21,46.25,45.71,46.45,45.78,45.35,44.03,44.18,44.22,44.57,43.42,42.66,43.13]


def test_rsi_matches_stockcharts_reference():
    r = ti.rsi(C, 14)
    assert r[13] is None
    # StockCharts publishes 70.53/66.32/66.55 from rounded intermediates; exact math on these closes gives 70.46/66.25/66.48
    assert r[14] == pytest.approx(70.464, abs=0.001)   # = 100-100/(1+(3.34/14)/(1.40/14)) hand-computed
    for got, ref in zip(r[14:17], (70.53, 66.32, 66.55)):
        assert got == pytest.approx(ref, abs=0.1)


def test_sma_ema():
    assert ti.sma([1, 2, 3, 4], 2) == [None, 1.5, 2.5, 3.5]
    e = ti.ema([1, 2, 3, 4, 5], 3)
    assert e[:2] == [None, None] and e[2] == 2 and e[3] == pytest.approx(3) and e[4] == pytest.approx(4)


def test_bollinger_flat_series_has_zero_width():
    lo, mid, up = ti.bollinger([10] * 25)
    assert lo[-1] == mid[-1] == up[-1] == 10


def test_macd_lengths_and_constant_zero():
    l, s, h = ti.macd([5.0] * 60)
    assert l[-1] == pytest.approx(0) and s[-1] == pytest.approx(0) and h[-1] == pytest.approx(0)
    assert l[24] is None and l[25] is not None


def test_atr_constant_range():
    h, l, c = [11] * 30, [9] * 30, [10] * 30
    assert ti.atr(h, l, c, 14)[-1] == pytest.approx(2)


def test_adx_strong_uptrend_high_and_directional():
    c = [100 + i for i in range(80)]
    a, p, n = ti.adx([x + 1 for x in c], [x - 1 for x in c], c, 14)
    assert a[-1] > 50 and p[-1] > n[-1]


def test_fibonacci_and_rr():
    f = ti.fibonacci(200, 100)
    assert f["0.618"] == pytest.approx(138.2) and f["0.5"] == 150
    assert ti.risk_reward(100, 95, 110) == 2
    with pytest.raises(ValueError): ti.risk_reward(100, 100, 110)


def test_candles():
    o, h, l, c = [10, 9.5], [10.5, 11.5], [9.5, 8.9], [9.6, 11.4]
    assert "bullish_engulfing" in ti.candle_patterns(o, h, l, c, 1)


def test_support_resistance():
    h = [5, 6, 7, 6, 5, 6, 7.01, 6, 5, 6, 7]
    l = [x - 2 for x in h]
    s, r = ti.support_resistance(h, l, window=2, tol=0.01)
    assert r and s


def test_breadth():
    b = ti.market_breadth(300, 100)
    assert b["ad_ratio"] == 3 and b["pct_advancing"] == 75


def test_position_size_risks_one_percent_and_caps():
    q = risk.position_size(1_000_000, 0.01, 100, 95)   # 10000 risk / 5 = 2000 sh, cap 20% = 2000
    assert q == 2000
    assert risk.position_size(1_000_000, 0.01, 100, 99.5) == 2000  # capped by 20% of capital
    assert risk.target_from_rr(100, 95, 2) == 110 and risk.stop_atr(100, 2) == 96


def test_costs_positive_and_slippage_adverse():
    m = risk.CostModel()
    assert m.fill_price(100, "BUY") > 100 > m.fill_price(100, "SELL")
    assert m.charges(100, 1000, "SELL") > m.charges(100, 1000, "BUY") - 5  # STT on sell
    assert m.charges(100, 1000, "BUY") > 0


def test_paper_broker_roundtrip_and_never_live():
    b = PaperBroker(capital=100_000)
    assert b.live_execution_enabled is False
    assert b.buy("TCS", 10, 1000, stop=950, target=1100)
    b.check_stops({"TCS": (1110, 1000)})
    assert "TCS" not in b.positions
    ex = [j for j in b.journal if j["type"] == "EXIT"][0]
    assert ex["pnl"] > 0 and ex["note"] == "target hit"
    assert not b.buy("X", 10_000, 1000)            # insufficient cash -> rejected & journaled
    assert b.journal[-1]["type"] == "REJECTED"


def test_daily_loss_limit_blocks_new_entries():
    b = PaperBroker(capital=100_000)
    b.cash = 97_000  # simulate a 3% loss vs day start (limit 2%)
    assert not b.buy("A", 1, 100)
    assert b.journal[-1]["reason"] == "max daily loss reached"


def test_backtest_no_lookahead_and_flat_signal():
    n = 50
    o = c = [100 + i for i in range(n)]
    flat = backtest(o, c, [0] * n)
    assert flat["trades"] == 0 and flat["return_pct"] == 0
    # signal on bar 9 buys at open of bar 10 (price 110), not at close of 9
    sig = [1 if i >= 9 else 0 for i in range(n)]
    r = backtest(o, c, sig, costs=risk.CostModel(0, 0, 0, 0, 0, 0, 0, 0, 0))
    assert r["return_pct"] == pytest.approx(100 * (149 / 110 - 1), rel=0.02)


def test_metrics():
    assert metrics.max_drawdown([100, 120, 90, 130]) == pytest.approx(0.25)
    s = metrics.trade_stats([10, -5, 20, -5])
    assert s["win_rate"] == .5 and s["profit_factor"] == 3
    assert metrics.sharpe([0.01, 0.01, 0.01]) is None  # zero variance: undefined, not invented
    assert metrics.sortino([0.01, -0.01, 0.02, -0.005]) is not None


def test_nse_client_blocks_non_whitelisted_tools():
    with pytest.raises(PermissionError):
        nse_client.call(nse_client.LIVE, "place_order", {})


def test_walk_forward_uses_only_train_for_selection_and_covers_test_once():
    from trading_terminal import walkforward as w
    import random
    random.seed(1)
    c = [100.0]
    for _ in range(499): c.append(c[-1] * (1 + random.gauss(0.0003, 0.01)))
    o = c[:]
    wf = w.walk_forward(o, c, train=200, test=50)
    assert len(wf["windows"]) == (500 - 200) // 50
    assert len(wf["oos_returns"]) == len(wf["windows"]) * 49   # each window: 50 bars -> 49 returns
    # changing FUTURE bars (after the first test window) must not change the first window's pick
    c2 = c[:250] + [x * 3 for x in c[250:]]
    wf2 = w.walk_forward(c2[:], c2, train=200, test=50)
    assert wf["windows"][0]["pick"] == wf2["windows"][0]["pick"]
    with pytest.raises(ValueError): w.walk_forward(o[:100], c[:100])


def test_bonus_adjustment_removes_artificial_gap():
    rows = [{"date": "2024-10-25", "open": 2600, "high": 2700, "low": 2590, "close": 2655.7},
            {"date": "2024-10-28", "open": 1330, "high": 1340, "low": 1320, "close": 1334.35}]
    out = nse_client.apply_adjustments(rows, [{"exDate": "2024-10-28", "adjustmentFactor": 0.5},
                                              {"exDate": "2024-08-19", "adjustmentFactor": 1.0}])
    assert out[0]["close"] == pytest.approx(1327.85) and out[1]["close"] == 1334.35
    assert rows[0]["close"] == 2655.7  # input untouched


def test_rsi_signal_is_stateful_and_causal():
    from trading_terminal import walkforward as w
    c = [100 - i for i in range(20)] + [80 + 2 * i for i in range(20)]   # fall then rebound
    sig = w.rsi_signals(c, 5, 30, 60)
    assert 1 in sig and sig[0] == 0
    first = sig.index(1)
    assert all(v == 1 for v in sig[first:first + 3])                       # holds until RSI exceeds exit
    # truncating the future must not change earlier signals
    assert w.rsi_signals(c[:30], 5, 30, 60) == sig[:30]


def test_universe_loader_handles_nse_csv_and_plain_list(tmp_path):
    from trading_terminal import universe_fixed as u
    a = tmp_path / "a.csv"; a.write_text("Company Name,Industry,Symbol,Series,ISIN Code\nX,y,infy,EQ,z\nDummy,y,DUMMYHDLVR,EQ,z\nX,y,INFY,EQ,z\n")
    assert u.load_symbols(str(a)) == ["INFY"]
    b = tmp_path / "b.txt"; b.write_text("tcs\nsbin\n")
    assert u.load_symbols(str(b)) == ["TCS", "SBIN"]


def test_breakout_signal_causal_and_exits():
    from trading_terminal import walkforward as w
    c = [10.0] * 30 + [11, 12, 13, 14] + [13, 12, 9, 8] + [8.0] * 5
    sig = w.breakout_signals(c, 20, 5)
    assert sig[29] == 0 and sig[30] == 1                      # enters on the first close above prior 20-bar high
    assert sig[-1] == 0                                       # exits after falling below prior 5-bar low
    assert w.breakout_signals(c[:35], 20, 5) == sig[:35]      # future bars cannot change the past


def test_rsi_trend_filter_blocks_entries_below_ma_and_is_causal():
    from trading_terminal import walkforward as w
    down = [200 - i for i in range(120)]                         # persistent downtrend: RSI oversold, but price below SMA
    assert 1 not in w.rsi_trend_signals(down, 5, 30, 60, 50)
    assert 1 in w.rsi_signals(down, 5, 30, 60)                   # the unfiltered rule would have bought
    up_dip = [100 + i for i in range(80)] + [180 - 3 * i for i in range(8)] + [156 + i for i in range(20)]
    sig = w.rsi_trend_signals(up_dip, 5, 30, 60, 50)
    assert 1 in sig                                              # dips in an uptrend are bought
    assert w.rsi_trend_signals(up_dip[:90], 5, 30, 60, 50) == sig[:90]


def test_regime_is_causal_and_labels_trends():
    from trading_terminal import regime as rg
    up = [{"date": f"d{i:03d}", "close": 100 + i} for i in range(200)]
    r, _ = rg.regimes(up)
    assert r["d199"] == "bull" and r["d050"] is None
    down = [{"date": f"d{i:03d}", "close": 300 - i} for i in range(200)]
    assert rg.regimes(down)[0]["d199"] == "bear"
    # appending future bars must not change earlier labels
    r2, _ = rg.regimes(up + [{"date": f"e{i}", "close": 1} for i in range(20)])
    assert all(r2[k] == r[k] for k in r)


def test_paper_state_roundtrip_and_planning(tmp_path):
    from trading_terminal import paper_session as ps
    b = PaperBroker(capital=1_000_000)
    assert b.buy("AAA", 10, 100, 95, 110)
    p = str(tmp_path / "s.json"); b.save(p, {"pending": [{"x": 1}]})
    b2, extra = PaperBroker.load(p)
    assert b2.cash == b.cash and "AAA" in b2.positions and extra["pending"] == [{"x": 1}] and b2.live_execution_enabled is False
    sigs = {"AAA": {"date": "d", "close": 105, "rsi": 55, "atr": 2}, "BBB": {"date": "d", "close": 200, "rsi": 20, "atr": 4},
            "CCC": {"date": "d", "close": 50, "rsi": 25, "atr": 1}, "DDD": {"date": "d", "close": 80, "rsi": 45, "atr": 2}}
    new, _ = ps.plan_orders(b2, sigs, [])
    assert ("SELL", "AAA") in {(o["side"], o["symbol"]) for o in new}                  # held, RSI>50 -> exit queued
    buys = [o for o in new if o["side"] == "BUY"]
    assert [o["symbol"] for o in buys] == ["BBB", "CCC"]                              # most oversold first; DDD not oversold
    assert buys[0]["stop"] < 200 < buys[0]["target"] and buys[0]["qty"] > 0
    new2, _ = ps.plan_orders(b2, sigs, new)                                            # idempotent: no duplicate queueing
    assert new2 == []
