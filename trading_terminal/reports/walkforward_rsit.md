# Walk-forward: RSI mean-reversion + SMA trend filter (period, entry<, exit>, trend SMA) (HISTORICAL end-of-day, NSE Bhavcopy)

Grid 16 combos; train 250 bars, test 60, rolling; objective: train Sharpe; prices adjusted for bonus/splits; costs + 5 bps slippage; each test window starts flat; fixed comparison params (14, 30, 50, 200).

| Symbol | Walk-fwd ret % | Sharpe | Max DD % | Fixed ret % | Fixed Sharpe | Buy&hold ret % | Train Sharpe | Test Sharpe | Trades |
|---|---|---|---|---|---|---|---|---|---|
| RELIANCE | -1.28 | -0.28 | 2.84 | 2.02 | 0.35 | -7.73 | 0.61 | -0.69 | 1 |
| TCS | 0.00 | n/a | 0.00 | 0.00 | n/a | -29.66 | 0.95 | n/a | 0 |
| HDFCBANK | -0.09 | -0.01 | 2.38 | 2.36 | 1.02 | -24.24 | 1.09 | -0.04 | 2 |
| INFY | 0.00 | n/a | 0.00 | 0.00 | n/a | -27.80 | 0.62 | n/a | 0 |
| ICICIBANK | -4.56 | -0.63 | 7.98 | 0.00 | n/a | -1.50 | 1.12 | -0.68 | 5 |
| ITC | 0.00 | n/a | 0.00 | 0.00 | n/a | -33.02 | 0.59 | n/a | 0 |
| SBIN | -4.51 | -0.29 | 17.07 | 3.22 | 0.52 | 20.52 | 1.13 | 0.75 | 4 |
| LT | 2.96 | 0.32 | 7.11 | 0.18 | 0.05 | 7.33 | 0.87 | 0.93 | 5 |
| BHARTIARTL | -7.13 | -0.60 | 11.96 | 0.71 | 0.20 | 11.39 | 0.90 | -0.37 | 5 |

Pooled over 9 stocks: mean OOS return -1.62% vs buy&hold -9.41%; mean OOS Sharpe -0.25; total OOS trades 22; stocks with positive OOS return: 1/9.

Caveats: 6 windows per stock over ~1.5 years of one market regime; stocks are large caps chosen by me (survivorship/selection bias); price return only (no dividends); research only, not advice.
