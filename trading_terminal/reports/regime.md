# Market-regime check (HISTORICAL end-of-day, NSE Bhavcopy)

Regime from NIFTY 50 (close vs SMA100 and its 20-bar slope), known at the prior close. Strategies: fixed rules, equal-weight over 9 stocks (RELIANCE, TCS, HDFCBANK, INFY, ICICIBANK, ITC, SBIN, LT, BHARTIARTL), costs + slippage, adjusted prices, from each stock's bar 250 (2025-06-02 to 2026-12-07). Cells = average daily return annualised (compounded), for days in that regime. Small n means little confidence.

| Trend regime | bull (n=178) | sideways (n=92) | bear (n=105) |
|---|---|---|---|
| SMA 20/50 | 9.0% | -17.6% | -6.0% |
| RSI(14) 30/50 | -2.4% | 4.3% | 21.8% |
| Breakout 50/20 | 3.9% | -8.5% | -2.5% |
| RSI 30/50 + SMA200 | 0.0% | 1.7% | 0.9% |
| Buy & hold | -2.4% | -10.2% | 15.9% |

| Volatility regime | high-vol (n=153) | low-vol (n=222) |
|---|---|---|
| SMA 20/50 | -3.6% | -1.5% |
| RSI(14) 30/50 | 9.4% | 3.0% |
| Breakout 50/20 | -0.5% | -1.5% |
| RSI 30/50 + SMA200 | 0.7% | 0.6% |
| Buy & hold | 7.3% | -4.2% |

Latest regime (2026-12-07): **bull**, high-vol. NIFTY 50 close 25921.2.

Caveats: regime rules are my own simple definition; ~1.5 years and one market cycle, so each regime has a handful of episodes; annualising a few dozen days exaggerates; hand-picked stocks; price return; research only, not advice.
