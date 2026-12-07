# Walk-forward: RSI mean-reversion (period, entry<, exit>) (HISTORICAL end-of-day, NSE Bhavcopy)

Grid 12 combos; train 250 bars, test 60, rolling; objective: train Sharpe; prices adjusted for bonus/splits; costs + 5 bps slippage; each test window starts flat; fixed comparison params (14, 30, 50).

| Symbol | Walk-fwd ret % | Sharpe | Max DD % | Fixed ret % | Fixed Sharpe | Buy&hold ret % | Train Sharpe | Test Sharpe | Trades |
|---|---|---|---|---|---|---|---|---|---|
| RELIANCE | 11.03 | 0.62 | 6.90 | 20.05 | 1.03 | -7.73 | 1.35 | 0.91 | 4 |
| TCS | 0.95 | 0.12 | 13.93 | 19.84 | 0.96 | -29.66 | 0.72 | 0.47 | 4 |
| HDFCBANK | -1.97 | -0.10 | 13.43 | -3.22 | -0.13 | -24.24 | 1.20 | -0.22 | 21 |
| INFY | -0.95 | 0.02 | 15.65 | 5.78 | 0.37 | -27.80 | 0.46 | -0.13 | 5 |
| ICICIBANK | -3.66 | -0.17 | 17.16 | 6.33 | 0.55 | -1.50 | 1.55 | -0.09 | 13 |
| ITC | -18.70 | -0.99 | 24.10 | 3.53 | 0.27 | -33.02 | 0.38 | -0.96 | 13 |
| SBIN | -0.20 | 0.05 | 17.07 | 9.08 | 0.84 | 20.52 | 1.38 | 1.07 | 9 |
| LT | -0.93 | 0.03 | 18.22 | 6.58 | 0.50 | 7.33 | 1.65 | 0.43 | 7 |
| BHARTIARTL | 1.56 | 0.15 | 14.10 | 1.64 | 0.20 | 11.39 | 1.51 | 0.10 | 30 |

Pooled over 9 stocks: mean OOS return -1.43% vs buy&hold -9.41%; mean OOS Sharpe -0.03; total OOS trades 106; stocks with positive OOS return: 3/9.

Caveats: 6 windows per stock over ~1.5 years of one market regime; stocks are large caps chosen by me (survivorship/selection bias); price return only (no dividends); research only, not advice.
