# Trading terminal: final status (as of 2026-12-07)

Supersedes the status columns in `TRADING_TERMINAL_REPORT.md`; that file keeps the detailed history and test evidence (addenda 1-11).

| Extension | Class | What was verified | Cost | Required user action |
|---|---|---|---|---|
| NSE live (`mcp.nseindia.in/cmmkt/mcp`) | **Successfully installed** | 18 tools; real quotes for RELIANCE/TCS/HDFCBANK/NIFTY 50; LIVE, ~1-3 min delayed | free, no auth | none |
| NSE Bhavcopy (`.../bhavcopy/cm/mcp`) | **Successfully installed** | 25 tools; history, index history, corporate actions; HISTORICAL end-of-day. Not split/bonus adjusted: use `nse_client.adjusted_history` | free, no auth | none |
| Zerodha Kite | **Successfully installed** (read-only) | connected, 8 tools; orders, gtt, alerts denied by name in `.claude/settings.json`; EOD quotes matched NSE | free MCP | none; never approve order/GTT tools |
| Upstox | **Successfully installed**, limited use | connected, 18 tools, no quote/instrument search; no order tools reported by the local session (not independently seen) | free | none |
| Context7 | **Successfully installed** | 2 tools | free | none |
| Playwright MCP | **Configuration required** | package launches (v0.0.86); `.mcp.json` uses `cmd /c npx` (Windows only); browser tools never exercised | free | confirm in your `/mcp`; on macOS/Linux change back to `npx` |
| Financial Modeling Prep | **Authentication required** | endpoint reachable, 401 without key | free tier (limits unverified) | set `FMP_API_KEY`, restart `claude` |
| TradingView | **Authentication required** (blocked by vendor) | OAuth endpoint reachable; sign-in page returned CloudFront 403 twice | unknown | retry later / contact TradingView support |
| Firecrawl | **Failed** (credits exhausted) | connector authenticated, account out of credits | paid beyond allowance | top up only if you want it |
| Tavily, Apify, GitHub | **Authentication required** (not added to `.mcp.json`) | real endpoints, 401 | free tiers vary | create keys, then ask me to add them |
| Exa, Alpha Vantage | **Unavailable/unverified** | Cloudflare client block on automated probe | free tiers vary | verify in your own client |
| Alpaca (paper), Brave, Filesystem | **Configuration required** (templates only) | not installed or tested | free | say if wanted |
| Yahoo Finance, Perplexity, n8n, Desktop Commander, Power BI | **Not installed** | Yahoo unofficial scraping; Desktop Commander = broad shell access; others lack a verified official endpoint | - | say if wanted |
| Excel/Word/PDF reporting | **Successfully installed** | Finlight app exports (existing) | free | none |
| `trading_terminal/` kit (indicators, risk, paper broker, backtest, walk-forward, regime, universe study) | **Successfully installed** | 24 tests pass; live smoke test; SMA cross-checked against NSE's own tool | free | none |
| 12 agents, `/broker-test`, `CLAUDE.md` | **Successfully installed** | files in repo; deny rules confirmed in `/permissions` by the local session | free | none |

## Research outcome (HISTORICAL data, 48 of 50 Nifty 50 stocks, ~1.5 years, fixed rules, after costs)
No tested strategy shows a reliable edge. Trend-following (SMA, breakout) lost on average; RSI(14) 30/50 made money in 38/48 stocks with the best risk profile (equal-weight Sharpe 0.83, max drawdown 4.2% vs 12.1% buy & hold) but returned about half of buy & hold. Survivorship, one market cycle and few trades limit every conclusion. Details: `TRADING_TERMINAL_REPORT.md` addenda 5-11.

## Known limits
- Kite/Upstox deny rules cover this project folder only, not other folders or the Claude apps. Upstox deny names are unconfirmed guesses.
- Live data is NSE-only and ~1-3 min delayed; no options chain/OI, FII/DII or BSE source is connected or tested.
- Paper-trading engine is tested on synthetic cases and backtests; no live paper session has been run.
- Your Gmail address is in commit `230a010`'s author field (repo visibility unverified).
