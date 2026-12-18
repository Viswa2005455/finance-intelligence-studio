# Nifty 50 universe study (HISTORICAL end-of-day, NSE Bhavcopy)

Universe: official NSE Nifty 50 constituent file (user-supplied), 48 evaluated, 2 skipped: ETERNAL (409 bars), TMPV (275 bars). Fixed rules (never tuned): SMA 20/50, RSI(14) 30/50, Breakout 50/20, RSI 30/50 + SMA200. Each stock from its bar 250 to the latest bar (2025-06-02..2026-12-07); costs + 5 bps slippage; bonus/split-adjusted; price return only.

## Per-stock return % (strategy vs buy & hold)

| Symbol | SMA 20/50 | RSI(14) 30/50 | Breakout 50/20 | RSI 30/50 + SMA200 | Buy & hold |
|---|---|---|---|---|---|
| BSE | 40.8 | 9.0 | 7.5 | 9.0 | 52.5 |
| EICHERMOT | 11.7 | 0.1 | 11.5 | 0.0 | 52.1 |
| HINDALCO | 35.7 | -0.6 | 17.5 | 0.0 | 46.2 |
| SHRIRAMFIN | 3.6 | 5.0 | 22.1 | 0.0 | 40.8 |
| SBIN | 27.4 | 9.1 | 11.6 | 3.2 | 39.1 |
| APOLLOHOSP | 9.0 | 4.3 | -6.2 | 0.0 | 35.9 |
| JSWSTEEL | -2.8 | 0.0 | -13.3 | 0.0 | 35.6 |
| ADANIPORTS | -8.8 | 10.7 | -2.0 | 10.7 | 34.2 |
| TITAN | -3.3 | 2.4 | -13.3 | -2.4 | 31.3 |
| KOTAKBANK | 10.7 | -0.7 | -1.9 | 3.0 | 25.9 |
| TECHM | -14.7 | -0.7 | -10.4 | 0.0 | 22.4 |
| AXISBANK | -2.1 | 12.0 | 2.9 | 0.0 | 22.0 |
| GRASIM | -11.6 | 6.8 | -22.6 | 0.0 | 20.8 |
| BAJFINANCE | -27.0 | 2.3 | -1.6 | 0.0 | 18.5 |
| BAJAJ-AUTO | -15.7 | 5.3 | 0.3 | 0.0 | 17.9 |
| DRREDDY | -21.0 | 13.3 | -3.8 | 0.0 | 14.8 |
| ICICIBANK | -4.2 | 6.3 | -1.1 | 0.0 | 14.3 |
| SUNPHARMA | 5.9 | 4.6 | -9.3 | 0.0 | 14.2 |
| M&M | 8.2 | 9.7 | 18.8 | 6.2 | 13.2 |
| ASIANPAINT | 4.0 | -9.5 | 2.2 | 0.0 | 13.0 |
| LT | -26.4 | 6.6 | -13.7 | 0.2 | 12.9 |
| BHARTIARTL | 10.3 | 1.6 | 4.6 | 0.7 | 10.7 |
| MARUTI | 6.8 | -18.2 | 14.0 | -10.5 | 10.3 |
| BEL | -1.3 | 9.1 | -2.7 | 0.0 | 9.4 |
| NESTLEIND | -14.3 | 14.1 | -10.9 | 0.6 | 9.3 |
| ULTRACEMCO | -25.6 | 1.3 | -10.3 | 0.0 | 7.7 |
| INDIGO | 2.1 | 9.4 | -3.4 | 0.0 | 4.7 |
| ADANIENT | -3.7 | 38.5 | 19.0 | 0.0 | 3.7 |
| TATACONSUM | 5.3 | 2.8 | -1.6 | 0.0 | 2.8 |
| CIPLA | 6.3 | 2.8 | -13.8 | 0.0 | 1.5 |
| SBILIFE | 1.6 | 10.1 | -8.6 | 0.0 | 1.1 |
| TATASTEEL | -3.2 | 8.7 | -10.9 | 7.5 | 0.9 |
| NTPC | 2.3 | -2.1 | -6.6 | -3.2 | -1.5 |
| COALINDIA | 0.3 | 2.0 | -18.1 | 0.0 | -1.7 |
| MAXHEALTH | -10.5 | 3.2 | -11.6 | 0.0 | -3.2 |
| HINDUNILVR | -6.9 | 5.5 | 18.5 | 2.4 | -5.1 |
| ONGC | -2.4 | 0.1 | -10.9 | -3.6 | -5.6 |
| RELIANCE | -12.1 | 20.1 | -6.1 | 2.0 | -5.8 |
| HCLTECH | -3.2 | 3.1 | 10.5 | 0.0 | -7.6 |
| POWERGRID | -14.3 | 15.1 | -15.8 | 0.0 | -8.4 |
| HDFCBANK | -8.9 | -3.2 | 1.2 | 2.4 | -10.6 |
| BAJAJFINSV | -24.2 | -10.2 | -11.4 | 0.0 | -10.8 |
| TRENT | 0.1 | 4.3 | -13.7 | 0.0 | -11.7 |
| INFY | -7.8 | 5.8 | -12.6 | 0.0 | -21.8 |
| TCS | -5.3 | 19.9 | -9.8 | 0.0 | -23.1 |
| JIOFIN | -5.5 | -3.4 | -3.8 | 4.5 | -24.2 |
| HDFCLIFE | -22.1 | 5.7 | 2.4 | 0.0 | -24.5 |
| ITC | -8.2 | 3.5 | 6.9 | 0.0 | -27.2 |

## Pooled across stocks

| Strategy | Mean ret % | Median ret % | Positive | Beat buy&hold | Mean Sharpe | Trades | EW-portfolio ret % | EW Sharpe | EW max DD % |
|---|---|---|---|---|---|---|---|---|---|
| SMA 20/50 | -2.60 | -3.20 | 19/48 | 14/48 | -0.11 | 257 | -1.78 | -0.15 | 7.88 |
| RSI(14) 30/50 | 5.12 | 4.45 | 38/48 | 22/48 | 0.40 | 129 | 5.50 | 0.83 | 4.21 |
| Breakout 50/20 | -2.30 | -3.58 | 17/48 | 11/48 | -0.11 | 231 | -1.67 | -0.23 | 5.45 |
| RSI 30/50 + SMA200 | 0.68 | 0.00 | 13/48 | 16/48 | 0.37 | 20 | 0.73 | 0.82 | 0.45 |
| Buy & hold | 9.31 | 9.39 | 32/48 | - | 0.31 | 0 | 11.22 | 0.62 | 12.05 |

NIFTY 50 index over the same span: 4.87% (price index).

## By NIFTY 50 trend regime (annualised average daily return of the equal-weight book)

| Strategy | bull (n=178) | sideways (n=92) | bear (n=105) |
|---|---|---|---|
| SMA 20/50 | 1.2% | -7.8% | 1.6% |
| RSI(14) 30/50 | 0.2% | 4.6% | 9.4% |
| Breakout 50/20 | -1.8% | -3.1% | 2.1% |
| RSI 30/50 + SMA200 | 0.2% | 1.8% | -0.1% |
| Buy & hold | 0.9% | 7.6% | 22.7% |

Caveats: survivorship bias (today's 50 only; stocks dropped from the index are absent); one market cycle (~1.5 years); fixed rules but the period is what it is; long-only cash periods flatter results in falling markets; regime label lags; price return only; research only, not advice.
