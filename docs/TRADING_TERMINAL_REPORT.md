# Trading terminal — installation report (2026-12-07)

**Environment:** cloud container (Ubuntu 24.04, Node 22.23, npm 10.9, Python 3.13, Git 2.43, uv 0.11, Claude Code 2.1.337). **Claude Desktop is not present here**; `.mcp.json` is project-scoped, so Claude Code in this repo (and any clone) picks it up. No existing MCP servers were configured, so nothing needed backing up or de-duplicating. Network allowlist was extended for 6 official hosts (with user approval).

Status key: **OK** = tested end to end · **AUTH** = reachable, user login/key needed · **CONFIG** = added to config, not tested · **NOT ADDED** · **FAILED**

| Extension | Install | Connection | Auth | Cost | Capabilities | Data | Errors / notes | User action |
|---|---|---|---|---|---|---|---|---|
| NSE live (`mcp.nseindia.in/cmmkt/mcp`) | OK | OK, 18 tools | none | free | stock/index quotes, gainers/losers, live indices, market wrap | LIVE, ~1–3 min delayed per NSE; tested 15:03 IST | none | none |
| NSE Bhavcopy (`/bhavcopy/cm/mcp`) | OK | OK, 25 tools | none | free | history, breadth, volatility, MAs, 52-wk, corporate actions, index data | HISTORICAL (end-of-day) | none | none |
| Zerodha Kite (`mcp.kite.trade/mcp`) | OK (local) | connected, 8 tools (see Addendum 4); my cloud probe was Cloudflare-blocked | AUTH done by you | free MCP; Kite Connect API is paid | per Zerodha: read-only except GTT | live after login | cannot list tools here | open Claude Code `/mcp`, authenticate; never approve GTT |
| Upstox (`mcp.upstox.com/mcp`) | OK (local) | connected, 18 tools, no quote tools (see Addendum 4) | AUTH done by you | free account | broker data | live after login | as above | authenticate via `/mcp` |
| TradingView (`mcp.tradingview.com/mcp`) | CONFIG | reachable, HTTP 401 OAuth | AUTH | plan-dependent (unverified) | charts/data | unknown until login | – | authenticate via `/mcp` |
| Financial Modeling Prep | CONFIG | reachable, HTTP 401 | AUTH (`FMP_API_KEY`) | free tier exists, limits unverified | fundamentals, statements | EOD/delayed | – | export `FMP_API_KEY` |
| Firecrawl | claude.ai connector already present | FAILED for use: account out of credits (resets ~12:07 UTC; paid top-up needed otherwise) | OAuth done | paid beyond allowance | search/scrape | live web | `Insufficient credits` | none required; I did not buy anything |
| Context7 | CONFIG | see addendum | none | free | docs lookup | – | – | – |
| Playwright MCP | CONFIG | `npx @playwright/mcp` v0.0.86 launches; browser tools not exercised | none | free | docs lookup; browser | – | untested | run `/mcp` to confirm |
| Alpha Vantage, Exa, Tavily, Brave, Apify, GitHub, Filesystem, Alpaca (paper) | NOT ADDED (templates in `trading_terminal/mcp/optional.mcp.json`) | not tested | keys needed | free tiers vary | – | – | endpoints unverified | decide which you want, supply keys |
| Yahoo Finance, Perplexity, n8n, Desktop Commander, Power BI | NOT ADDED | – | – | – | – | – | Yahoo = unofficial scraping (ToS/reliability); Desktop Commander gives broad shell access, conflicts with restricted permissions; others lack a verified official endpoint | tell me if you want any |
| Excel/Word/PDF reporting | OK (existing Finlight exports) | – | – | free | formula-driven Excel, Word, PDF | – | – | – |
| Analytics engine `trading_terminal/` | OK, 17/17 tests pass | live smoke test OK | – | free | RSI, MACD, EMA/SMA, VWAP, Bollinger, Fibonacci, ATR, ADX, S/R, candles, OBV, breadth, R:R; sizing, costs, slippage, limits; paper broker + journal; backtester; Sharpe/Sortino/PF/drawdown | – | – | – |
| 12 agents | OK (`.claude/agents/`) | – | – | – | scoped tools, no broker order tools | – | – | – |

## Verification evidence
- RELIANCE LTP 1332.9 (-0.66%), TCS 2659.7 (+4.43%), HDFCBANK 864.55 (+0.32%), NIFTY 50 25811.75 (+0.44%) at ~15:03 IST 2026-12-07 from NSE live.
- My SMA20 from bhavcopy history equals NSE's own `moving_average` tool (1354.15 / 2484.27 / 829.23).
- RSI checked against a hand calculation (a published reference differs by 0.07 because it uses rounded intermediates).

## Not done / limits
- Kite, Upstox, TradingView, FMP connectivity beyond reachability, options chain/OI, FII/DII and BSE data are **untested** until you authenticate. Rate limits for these are not known; NSE servers' limits were not documented in what I could find.
- Cost model rates are approximations; verify with your broker's calculator.
- Safety: order/GTT tools for Kite/Upstox are denied in `.claude/settings.json` (tool names assumed from Kite's README; confirm against the real tool list after login).

## Addendum: backtest and paper run (HISTORICAL, 246 daily bars to 2026-12-04, NSE Bhavcopy)
SMA20/50 crossover, long-only, next-open fills, full costs + slippage. See `trading_terminal/reports/performance.html` (`python3 -m trading_terminal.run_report`).

| Symbol | Buy&hold | Backtest | Trades | Sharpe | Max DD | Paper run (1% risk, 2xATR stop) |
|---|---|---|---|---|---|---|
| RELIANCE | -12.7% | -10.6% | 4 | -1.39 | 11.0% | -1.75%, 3 trades |
| TCS | -20.3% | -4.1% | 3 | -0.22 | 12.3% | -0.95%, 2 trades |
| HDFCBANK | -13.8% | -6.6% | 3 | -0.56 | 15.7% | -0.35%, 2 trades |

Three or four trades per stock is far too few to judge the strategy; this demonstrates the pipeline, not an edge. No out-of-sample split yet.

## Addendum 2: optional servers probed (initialize only)
| Server | Result | Status |
|---|---|---|
| Tavily | HTTP 401, real endpoint | AUTH: needs `TAVILY_API_KEY` |
| Apify | HTTP 401, real endpoint | AUTH: needs `APIFY_TOKEN` |
| GitHub (`api.githubcopilot.com/mcp/`) | HTTP 401 | AUTH: needs a PAT |
| Exa, Alpha Vantage | Cloudflare 1010 client block | unverified |
Kept in `trading_terminal/mcp/optional.mcp.json`, not `.mcp.json`: an unset `${VAR}` can stop a server config loading. Add an entry once you have its key. Context7 verified: 2 tools (`resolve-library-id`, `query-docs`).

## Addendum 3: local Windows session (user-reported `/mcp` screen)
Connected: kite (8 tools), upstox (18), nse-live (18), nse-bhavcopy (25), context7 (2). Needs sign-in: tradingview (sign-in page returned a CloudFront 403 on TradingView's side). fmp: `FMP_API_KEY` not set. playwright failed on Windows; `.mcp.json` now launches it via `cmd /c npx` (Windows only; on macOS/Linux change back to `npx`). Broker data tests and order-tool name check pending.

TradingView: skipped by the user after repeated CloudFront 403 on TradingView's sign-in page (Request IDs recorded in chat only). Status: authentication required / blocked on vendor side.

## Addendum 4: broker read-only test (`/broker-test`, run by the user in a local Windows session, 2026-12-07 ~18:08 local)
| Server | Connected | Tools | Order-capable | Data | Errors |
|---|---|---|---|---|---|
| Kite | yes | 8 (5 usable, 3 blocked) | `orders`, `gtt`, `alerts` (now denied by name) | end-of-day, 7 Dec (market closed) | none |
| Upstox | yes | 18 | none reported by the local session | no quote or instrument-search tool; IPO tools only | none |

- Kite NIFTY 50: 25,921.20, +0.87%; consistent with the NSE live feed (25,811.75 at 15:03 IST, previous close 25,698.9). Only the NIFTY row was seen by me; RELIANCE/TCS/HDFCBANK rows were not reviewed. Kite reports `net_change` 0 for stocks, so use NSE for day changes.
- Limits seen in tool descriptions: Kite `market` 500 instruments/call; Upstox `get-ipos` 30 records/page. No rate-limit or free/paid statement found.
- Safety: the original guessed deny names (`place_order`, etc.) did not match Kite's real tools; `.claude/settings.json` now also denies `mcp__kite__orders`, `mcp__kite__gtt`, `mcp__kite__alerts`. Upstox deny names remain guesses; the tool list was reported by the local session and not independently seen by me. The block is project-scoped only and does not cover other folders or the Claude apps. Re-run `/broker-test` after either vendor updates its server.
- Upstox cannot supply prices for this terminal; NSE feeds and Kite cover market data.

## Addendum 5: walk-forward backtest (HISTORICAL, NSE Bhavcopy, 626 bars 2024-05-27..2026-12-07)
`python3 -m trading_terminal.walkforward` -> `trading_terminal/reports/walkforward.md`. SMA fast in (5,10,20) x slow in (30,50,100); parameters picked by train Sharpe on 250 bars, traded on the next unseen 60 bars; 6 out-of-sample windows from 2025-05-30; costs + 5 bps slippage; each window starts flat.

| Symbol | Walk-forward OOS ret / Sharpe | Fixed 20/50 | Buy & hold | Mean train vs test Sharpe |
|---|---|---|---|---|
| RELIANCE | -7.8% / -0.52 | -12.6% / -0.76 | -7.7% / -0.15 | 0.40 vs -0.65 |
| TCS | -14.3% / -0.73 | -5.6% / -0.20 | -29.7% / -0.80 | 0.03 vs -0.83 |
| HDFCBANK | -1.4% / -0.05 | -9.5% / -0.53 | -24.2% / -0.88 | 0.76 vs 0.18 |

Reading: no evidence of an edge. Test Sharpe is below train Sharpe for all three (typical of overfitting or regime change). The strategy mostly lost less than buy & hold by being flat in falls, not by making money. 0-2 trades per window and 6 windows: statistically weak.

**Data issue found and fixed:** the Bhavcopy feed is NOT split/bonus adjusted. RELIANCE (1:1 bonus, ex 2024-10-28) and HDFCBANK (1:1 bonus, ex 2025-08-26) show a ~50% artificial price gap. The first walk-forward run on unadjusted data showed HDFCBANK buy & hold -62% and fixed 20/50 -52.7%, which was wrong. `nse_client.adjusted_history` now back-adjusts using NSE's own `get_corporate_actions` factors (tested). Dividends are not added (price return). The earlier `performance.html` backtest (bars from 2025-12-04) starts after both bonuses and is unaffected. Any analysis spanning an ex-date must use adjusted data.

## Addendum 6: RSI mean-reversion walk-forward (9 large caps, same method as Addendum 5)
`python3 -m trading_terminal.walkforward rsi RELIANCE TCS HDFCBANK INFY ICICIBANK ITC SBIN LT BHARTIARTL` -> `trading_terminal/reports/walkforward_rsi.md`. Long when RSI(n) < entry, exit when RSI > exit; grid n in (2,5,14), entry (20,30), exit (50,60); train 250 / test 60 bars; costs + slippage; bonus/split-adjusted prices; 6 OOS windows per stock from 2025-05-30; 106 OOS trades in total.

- **Re-optimised walk-forward:** pooled mean OOS return -1.43% vs buy & hold -9.41%; mean OOS Sharpe -0.03; positive in 3 of 9 stocks. Test Sharpe was below train Sharpe in all 9 (overfitting to the training window). ITC was the worst (-18.7%).
- **Fixed textbook setting RSI(14) <30 / >50** (chosen before running, not optimised): OOS return positive in 8 of 9 stocks, mean about +7.7%, and it beat the re-optimised version in 8 of 9. It lagged buy & hold in the three stocks that rose (SBIN, LT, BHARTIARTL).
- **Reading:** most of the apparent edge is that a long-only, mostly-in-cash strategy loses less than buy & hold in a falling market (mean buy & hold -9.4%); that is not proof of timing skill. RSI(14)<30 signals are rare, so trade counts are small. 9 hand-picked large caps, one regime, ~1.5 years: weak evidence. Re-optimising each window made results worse, not better.
- `nse_client` now retries transient 429/5xx (read-only calls only); NSE returned a 503 once during the run.

## Addendum 7: fixed RSI(14) <30 / >50 on the 9 hand-picked large caps (not the Nifty 50)
`python3 -m trading_terminal.universe_fixed trading_terminal/data/largecaps9.txt --out fixed_rsi_9_largecaps` -> `trading_terminal/reports/fixed_rsi_9_largecaps.md`. No optimisation; evaluated from each stock's bar 250 to 2026-12-07 (about 376 bars), costs + slippage, bonus/split-adjusted, price return. The full Nifty 50 run is pending: the official constituent list could not be obtained automatically (NSE archive host did not answer; search results were inconsistent).

Pooled: mean return +7.74% (median +6.33%) vs buy & hold -1.27% (median -5.76%); positive in 8/9; beat buy & hold in 5/9; mean Sharpe 0.51; 34 trades in total. It won where the stock fell (TCS, INFY, ITC, RELIANCE) and lagged where it rose strongly (SBIN +9% vs +39%, ICICIBANK, LT, BHARTIARTL); HDFCBANK lost 3.2%. The buy & hold figures here differ from Addendum 6 because this window runs to the latest bar instead of stopping at the last full 60-bar test window. Same caveats: 9 hand-picked stocks (selection and survivorship bias), one regime, few trades. Not evidence of an edge.

## Addendum 8: Donchian breakout walk-forward (same 9 stocks, same method as Addendum 5/6)
`python3 -m trading_terminal.walkforward brk RELIANCE TCS HDFCBANK INFY ICICIBANK ITC SBIN LT BHARTIARTL` -> `trading_terminal/reports/walkforward_brk.md`. Long when close > highest close of the previous N bars, exit when close < lowest close of the previous M bars; grid N in (20,50,100), M in (10,20,50), M<=N; train 250 / test 60 bars; fixed comparison (50,20); costs + slippage; adjusted prices.

- Re-optimised walk-forward: mean OOS return -2.47% vs buy & hold -9.41%; mean OOS Sharpe -0.28; positive in 3/9 (SBIN +22.1%, BHARTIARTL +11.9%, HDFCBANK +2.1%); 54 OOS trades.
- Fixed (50,20): mean about -2.3% (computed from the table), positive in 4/9.
- Test Sharpe was below train Sharpe in all 9 stocks. Losses came from false breakouts in range-bound names (TCS -16.0%, LT -14.0%, INFY -12.3%, RELIANCE -10.4%). It only worked in the two clear uptrends (SBIN, BHARTIARTL); even there it roughly matched buy & hold rather than beating it clearly.
- Versus the other strategies on this sample: RSI mean-reversion (fixed) was clearly better; the SMA crossover was similar to this. All are weak evidence: few trades, 9 hand-picked stocks, one regime. No edge shown.

## Addendum 9: RSI mean-reversion + SMA trend filter (same 9 stocks, same walk-forward)
`python3 -m trading_terminal.walkforward rsit ...` -> `trading_terminal/reports/walkforward_rsit.md`. Enter only when RSI(n) < entry AND close > SMA(trend); exit when RSI > exit. Grid: RSI period (5,14) x entry (20,30) x exit (50,60) x trend SMA (100,200); fixed comparison RSI(14) 30/50 + SMA200 (chosen before running).

- Walk-forward: mean OOS return -1.62% vs buy & hold -9.41%; positive in only 1/9; 22 OOS trades; Sharpe undefined for the 3 stocks with no trades (TCS, INFY, ITC).
- Fixed RSI(14) 30/50 + SMA200: about +0.9% mean (computed from the table), positive in 5/9, almost no trades in several names.
- The filter removed most of the unfiltered RSI's trades, and with them most of its profit (unfiltered fixed rule: about +7.7% mean, Addendum 7). Those gains came mainly from buying oversold bounces in stocks that were in downtrends (TCS, INFY, ITC), exactly what the filter blocks. So on this sample the trend filter made the strategy safer (max drawdowns mostly under 12%, 0 trades while stocks fell) but not better. 22 trades in total is far too few to conclude anything.

## Addendum 10: market-regime check (`python3 -m trading_terminal.regime` -> `trading_terminal/reports/regime.md`)
Regime of each day from NIFTY 50 (close vs SMA100 and its 20-bar slope: bull / sideways / bear), known at the prior close, plus a high/low realised-volatility split. Fixed strategies, equal-weight over the 9 large caps, from 2025-06-02 to 2026-12-07 (375 days). Cells are annualised average daily returns.

| Strategy | bull (178d) | sideways (92d) | bear (105d) |
|---|---|---|---|
| SMA 20/50 | +9.0% | -17.6% | -6.0% |
| RSI(14) 30/50 | -2.4% | +4.3% | +21.8% |
| Breakout 50/20 | +3.9% | -8.5% | -2.5% |
| RSI 30/50 + SMA200 | 0.0% | +1.7% | +0.9% |
| Buy & hold (these 9) | -2.4% | -10.2% | +15.9% |

- **Pattern:** trend-following (SMA, breakout) earned only in the bull regime and lost in sideways/bear; mean-reversion RSI earned in sideways/bear and lost slightly in bull; the trend-filtered RSI was near zero everywhere because it rarely trades. No strategy worked in all regimes, which is the main finding.
- **Latest regime: bull, high volatility** (NIFTY 50 25,921.20 on 2026-12-07). In bull days on this sample the plain RSI was the weakest and the SMA crossover the strongest. This describes the past; it is not a forecast.
- **Caveats that matter:** the SMA100-based label lags, so early rebounds are still tagged "bear" (this inflates the bear-regime numbers for dip-buying); these 9 stocks fell on average even on index-bull days (buy & hold -2.4%), so they are not the index; ~1.5 years is only a handful of regime episodes; annualising 90-180 days exaggerates. A regime-switching rule has NOT been tested and would be easy to overfit on this little data.

## Addendum 11: full Nifty 50 study (official NSE constituent list, 48 of 50 evaluated)
`python3 -m trading_terminal.nifty50_study trading_terminal/data/nifty50.csv` -> `trading_terminal/reports/nifty50_study.md` (per-stock table, pooled stats, equal-weight portfolio, regime split). Four fixed rules, none tuned; each stock from its bar 250 (2025-06-02) to 2026-12-07; costs + slippage; bonus/split-adjusted; price return. ETERNAL (409 bars, renamed from Zomato in 2025) and TMPV (275 bars, post-demerger listing) were skipped because they lack the full ~626-bar history; the loader now handles such symbols without crashing (the first run crashed on a wrong result key in my code and a catch-all that hid it; both fixed).

| Strategy (48 stocks) | Mean ret % | Positive | Beat buy&hold | Trades | EW portfolio ret % | EW Sharpe | EW max DD % |
|---|---|---|---|---|---|---|---|
| SMA 20/50 | -2.60 | 19/48 | 14/48 | 257 | -1.78 | -0.15 | 7.9 |
| RSI(14) 30/50 | +5.12 | 38/48 | 22/48 | 129 | +5.50 | 0.83 | 4.2 |
| Breakout 50/20 | -2.30 | 17/48 | 11/48 | 231 | -1.67 | -0.23 | 5.5 |
| RSI 30/50 + SMA200 | +0.68 | 13/48 | 16/48 | 20 | +0.73 | 0.82 | 0.45 |
| Buy & hold | +9.31 | 32/48 | - | - | +11.22 | 0.62 | 12.1 |

NIFTY 50 index over the same span: +4.87% (price). Findings: (1) trend-following (SMA, breakout) lost money on average; (2) the fixed RSI made money in 38/48 stocks and had the best risk profile (Sharpe 0.83 vs 0.62, max drawdown 4.2% vs 12.1%) but returned less than buy & hold (+5.5% vs +11.2% equal-weight) and beat it in fewer than half the stocks (22/48); (3) the earlier 9-stock RSI result (+7.7% vs -1.3% buy & hold) was flattered by the weak stocks in that hand-picked set: on all 48, buy & hold is ahead on return; (4) RSI earned mostly in sideways/bear regimes (+4.6%/+9.4% annualised) and nothing in bull (+0.2%); trend-following showed no consistent edge in any regime. Equal-weight buy & hold (+9.3% mean) beat the cap-weighted index (+4.9%), and today's constituents are by construction survivors (e.g. BSE +52%), so buy & hold is itself inflated by survivorship. Few trades per stock (about 2.7 for RSI); one ~1.5-year market cycle; no statistical significance tests. No strategy here shows a reliable edge after costs.
