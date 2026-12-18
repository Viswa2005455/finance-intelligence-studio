# Walk-forward: Donchian breakout (entry lookback N, exit lookback M) (HISTORICAL end-of-day, NSE Bhavcopy)

Grid 8 combos; train 250 bars, test 60, rolling; objective: train Sharpe; prices adjusted for bonus/splits; costs + 5 bps slippage; each test window starts flat; fixed comparison params (50, 20).

| Symbol | Walk-fwd ret % | Sharpe | Max DD % | Fixed ret % | Fixed Sharpe | Buy&hold ret % | Train Sharpe | Test Sharpe | Trades |
|---|---|---|---|---|---|---|---|---|---|
| RELIANCE | -10.35 | -0.94 | 18.34 | -6.66 | -0.43 | -7.73 | 0.41 | -0.41 | 8 |
| TCS | -16.00 | -1.27 | 16.91 | -9.77 | -0.61 | -29.66 | -0.05 | -1.59 | 8 |
| HDFCBANK | 2.14 | 0.26 | 3.66 | 0.46 | 0.08 | -24.24 | 0.60 | 0.27 | 3 |
| INFY | -12.29 | -0.72 | 14.15 | -12.63 | -0.69 | -27.80 | 0.04 | -1.33 | 6 |
| ICICIBANK | -2.41 | -0.09 | 18.02 | -1.33 | -0.02 | -1.50 | 0.27 | -0.82 | 6 |
| ITC | -3.29 | -0.52 | 7.52 | 6.85 | 0.73 | -33.02 | -0.89 | -1.55 | 3 |
| SBIN | 22.11 | 0.97 | 20.18 | 11.73 | 0.60 | 20.52 | 1.42 | 1.06 | 5 |
| LT | -14.02 | -0.89 | 19.18 | -13.68 | -0.80 | 7.33 | -0.02 | -1.21 | 9 |
| BHARTIARTL | 11.94 | 0.68 | 10.59 | 4.64 | 0.30 | 11.39 | 0.88 | 0.52 | 6 |

Pooled over 9 stocks: mean OOS return -2.47% vs buy&hold -9.41%; mean OOS Sharpe -0.28; total OOS trades 54; stocks with positive OOS return: 3/9.

Caveats: 6 windows per stock over ~1.5 years of one market regime; stocks are large caps chosen by me (survivorship/selection bias); price return only (no dividends); research only, not advice.
