# Walk-forward results (HISTORICAL end-of-day, NSE Bhavcopy)

Grid fast in (5,10,20) x slow in (30,50,100); train 250 bars, test 60, rolling. Objective: train Sharpe. Prices adjusted for bonus/splits. Costs + 5 bps slippage; each test window starts flat.

## RELIANCE: 626 bars 2024-05-27..2026-12-07; OOS from 2025-05-30 (6 windows)

| Strategy | OOS return % | Sharpe | Sortino | Max DD % |
|---|---|---|---|---|
| Walk-forward (re-optimised) | -7.81 | -0.52 | -0.70 | 15.48 |
| Fixed 20/50 | -12.58 | -0.76 | -1.02 | 19.61 |
| Buy & hold | -7.73 | -0.15 | -0.23 | 27.28 |

Mean train Sharpe 0.40 vs mean test Sharpe -0.65. Picks: (20, 50), (20, 50), (20, 50), (20, 50), (20, 50), (10, 100); trades per window: 1, 1, 1, 1, 2, 0.

## TCS: 626 bars 2024-05-27..2026-12-07; OOS from 2025-05-30 (6 windows)

| Strategy | OOS return % | Sharpe | Sortino | Max DD % |
|---|---|---|---|---|
| Walk-forward (re-optimised) | -14.25 | -0.73 | -1.00 | 14.79 |
| Fixed 20/50 | -5.64 | -0.20 | -0.30 | 18.23 |
| Buy & hold | -29.66 | -0.80 | -1.10 | 43.60 |

Mean train Sharpe 0.03 vs mean test Sharpe -0.83. Picks: (10, 30), (10, 30), (10, 30), (10, 30), (5, 100), (10, 50); trades per window: 1, 2, 1, 1, 1, 2.

## HDFCBANK: 626 bars 2024-05-27..2026-12-07; OOS from 2025-05-30 (6 windows)

| Strategy | OOS return % | Sharpe | Sortino | Max DD % |
|---|---|---|---|---|
| Walk-forward (re-optimised) | -1.35 | -0.05 | -0.06 | 12.72 |
| Fixed 20/50 | -9.49 | -0.53 | -0.73 | 19.59 |
| Buy & hold | -24.24 | -0.88 | -1.20 | 32.85 |

Mean train Sharpe 0.76 vs mean test Sharpe 0.18. Picks: (10, 50), (10, 50), (10, 50), (10, 50), (10, 50), (10, 50); trades per window: 1, 1, 1, 0, 1, 2.

Caveats: few windows and few trades, so results are statistically weak; one market regime; prices back-adjusted for splits/bonuses using NSE factors but dividends are not added (price return); research only, not advice.
