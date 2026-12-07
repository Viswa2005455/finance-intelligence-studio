# Fixed RSI(14) <30 / >50 mean-reversion over the universe (HISTORICAL end-of-day, NSE Bhavcopy)

Universe file: largecaps9.txt; 9 evaluated, 0 skipped. Window per stock: from its bar 250 to 2026-12-07. Costs + 5 bps slippage; adjusted for bonus/splits; price return only.

| Symbol | Strategy ret % | Sharpe | Max DD % | Buy&hold ret % | Trades |
|---|---|---|---|---|---|
| RELIANCE | 20.06 | 1.03 | 4.92 | -5.76 | 4 |
| TCS | 19.87 | 0.97 | 13.26 | -23.06 | 6 |
| SBIN | 9.09 | 0.84 | 5.63 | 39.09 | 3 |
| LT | 6.58 | 0.50 | 7.34 | 12.92 | 2 |
| ICICIBANK | 6.33 | 0.55 | 8.06 | 14.28 | 3 |
| INFY | 5.79 | 0.37 | 14.58 | -21.81 | 4 |
| ITC | 3.53 | 0.27 | 13.93 | -27.16 | 6 |
| BHARTIARTL | 1.64 | 0.20 | 6.54 | 10.71 | 2 |
| HDFCBANK | -3.22 | -0.13 | 20.94 | -10.64 | 4 |

**Pooled (9 stocks):** mean return 7.74% (median 6.33%) vs buy&hold mean -1.27% (median -5.76%); positive in 8/9; beat buy&hold in 5/9; mean Sharpe 0.51; total trades 34.

Caveats: survivorship bias (current constituents only); one market regime; fixed rule chosen before testing, but the universe and period are what they are; long-only in-cash periods flatter results in falling markets; no dividends; research only, not advice.
