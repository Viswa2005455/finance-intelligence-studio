# Walk-forward: SMA crossover fast x slow (HISTORICAL end-of-day, NSE Bhavcopy)

Grid 9 combos; train 250 bars, test 60, rolling; objective: train Sharpe; prices adjusted for bonus/splits; costs + 5 bps slippage; each test window starts flat; fixed comparison params (20, 50).

| Symbol | Walk-fwd ret % | Sharpe | Max DD % | Fixed ret % | Fixed Sharpe | Buy&hold ret % | Train Sharpe | Test Sharpe | Trades |
|---|---|---|---|---|---|---|---|---|---|
| RELIANCE | -7.81 | -0.52 | 15.48 | -12.58 | -0.76 | -7.73 | 0.40 | -0.65 | 6 |

Pooled over 1 stocks: mean OOS return -7.81% vs buy&hold -7.73%; mean OOS Sharpe -0.52; total OOS trades 6; stocks with positive OOS return: 0/1.

Caveats: 6 windows per stock over ~1.5 years of one market regime; stocks are large caps chosen by me (survivorship/selection bias); price return only (no dividends); research only, not advice.
