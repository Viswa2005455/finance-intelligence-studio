# IDEAS-1000: what is built, what is not

Honest status. "Built" means it is in the app, has tests, and passed the checks listed at the bottom. Numbers refer to IDEAS-1000.md.
Most of the 1000 were never built: about 100 are done below. The rest remain.

## Built and tested
- **Adding entries fast (26, 29, 30, 41, 43, 44, 960):** type a sentence ("tea 20 yesterday", "salary 50k"), amounts like 2k or 1.5L, a safe calculator box (250+80*2), paste many lines with bad lines reported, warning for a likely duplicate, warning for an amount 10 times your usual, amount shown in words. Money log, "Quick add" card.
- **Finding and tidying (51–53, 56, 58–62, 66, 77–79, 95):** filters by amount, tag, date, category; grouping by day or month with totals; bulk category, tag and delete; merge categories; list of entries that need sorting; rule preview before it changes anything; similar category names found. (Logic and tests are done; the Money log screen already had several of these from earlier rounds. The new filters and merge are not on screen yet.)
- **Import (726–750):** column mapper for odd bank files, preview, skip top rows, reverse money in/out, many date styles, Dr/Cr and bracket amounts, rows that cannot be read listed with the reason, duplicates skipped, undo the last import, sample file.
- **Calculators (801–825) and planning (901–925), on the new Everyday calculators page:** SIP with yearly step-up, lump sum, inflation, rule of 72, FD and RD maturity, gratuity, discount, margin and markup, which pack is cheaper, bill split with tip, months to a goal, cost of a habit, trip fuel, runway, safe to spend, month-end guess, 30-day cash calendar, what-if income or cost change, windfall split, yearly cost into a monthly saving.
- **Budget methods (101–125 partly):** 50/30/20 check, zero-based plan, carry unspent budget, lean-month plan, daily allowance per category.
- **Life events and help (851–900 partly):** 13 planners with checklist and cost list (festival, school, wedding, baby, new job, job loss, moving, vehicle, home, small business, illness, death in the family, retirement), year-end checklist, searchable help with 12 answers, common mistakes, keyboard shortcuts.
- **Reading and display (476–500 partly, 551–575 partly):** dyslexia-friendly font, line spacing, larger buttons, sepia colours, compact density, left-handed layout, simple mode, accessibility statement. Settings, "My display".
- **Data safety (451–475 partly):** list of everything stored with sizes, safety snapshots (newest 3 kept) with restore, remove entries older than N years.
- **Menu modes (826–850 partly):** shorten the menu for Just me, Family, Shop owner, Freelancer, Student, Senior; one click back to Everything. (These hide pages; they do not add separate screens per person.)
- **Shared costs and papers (945–947, 343–345):** equal split between people with the fewest payments; where important papers are kept, with expiry and nominee reminders. Household, "Shared costs and papers".
- **Trust (682, 499):** About page shows which web addresses this page load contacted, read from the browser.
- **Reflections (705, 722–724):** private notes for how you feel about money, purchases you regret, money that made you happy.
- **Bug fixed along the way:** the hide-amounts button had pushed the phone top bar sideways on every page.

- **Reports (355, 363, 364, 369, 370, 372, 373, 375):** compare any two months, savings rate by month, plain-words paragraph, and an income summary for a bank, landlord or visa form with exact, rounded or hidden amounts. Monthly report page.
- **Debt (310 notes, 312–314, 317, 320–322, 324):** money lent to friends with reminder texts, gold loan, interest paid so far, payoff milestones, missed-payment log, debt-to-income bands, lower-rate script, foreclosure checklist. Borrowing tools, last tab.
- **Savings goals (161, 165, 167, 170):** gift goals with a date, pace against the last 3 months' savings, goal card to print, retirement estimate with its assumptions shown. Most other goal ideas (templates, photo, priority, pause, milestones, round-ups, inflation, what-if, emergency fund, trophy shelf) were already built earlier.
- **Tax and investments (258, 265, 269–271, 294, 295, 298–300):** notice reply tracker, monthly dates (TDS on rent, PF, ESI, GST) with days left, professional-tax note, interest income for the tax year, age rule of thumb, a risk questionnaire that only explains, watchlist without prices, a "why I bought" journal, and a fund-fee impact calculator. Tax folder and Holdings, Plans tab. Most other tax and investment ideas already existed.
- **Shops and invoices (176, 177, 183, 187, 195–198, 200, 204–206, 209, 217, 219, 220, 223, 224):** expiry dates, dead stock, home delivery cash tracker, staff advances with recovery, monthly profit with owner drawings kept apart, festival stock planner, price tag sheet; print-ready invoice, proforma, quotation and credit note with logo, bank block, terms, round-off, advance and amount in words, and a year-end list for the accountant. Shop book, "More shop tools" tab; Invoices page.
- **Phone and accessibility (437, 438, 483 partly, 492, 497, 500, 449):** text size slider 100–150% (higher is left to the browser's own zoom so pages do not scroll sideways), small vibration on taps (off by default), install-to-home-screen steps for iPhone and Android with a one-tap install where offered, read-aloud on every money lesson, voice input for reflection notes, an accessibility problem report you copy (nothing is sent), and a test that key pages do not scroll sideways at 320px.
- **Today, search and finding entries (51–53, 58–62, 77–79, 379, 382, 392–397, 403, 425):** Sunday, month-start, month-end, new-year and salary-day prompts (hide for the day), festivals you add with a heads-up, next 7 days of bills, a tip a day, recent searches, a not-found page that suggests pages; and on Money log a Find and tidy card (search by words, amount, category, date; group by day or month; bulk category, tag, delete; undo; merge look-alike categories).

## Not built, and why
- **More languages (501–525):** a correct Marathi, Gujarati, Kannada, Malayalam, Punjabi and Odia translation needs a native reader. I did not want to ship guesses.
- **Items marked [service] or [deferred]** (bank linking, cloud sync, offline install, notifications when closed, biometric lock, email or SMS, custom domain, etc.).
- **Marketing site (651–675):** needs real screenshots, a real video and real testimonials.
- **Backend (626–650), speed budgets (576–600), code-quality tooling (601–625):** not started in this round.
- **Most of the rest:** per-page polish ideas, extra reports, more invoice and shop options, tax extras. Many were already built in earlier rounds (see IDEAS-500); the others are open.

## Checks
See the final message of the session for the test results. Nothing is committed.

## Second list (IDEAS-1000-V2, numbers 1001–2000)
Most of the second list has not been checked against the app one by one; several items already existed (backup reminder, health check, page titles, error screen, price-rise detection, warranty dates, planning budgets).

Built or fixed in this run:
- 1065–1067: warning when the browser refuses to save.
- 1068: screens and browser tabs stay in step. Also fixes a bug where the Money log finder could be overwritten by the list above it.
- 1076–1079: recently deleted Money log entries for 30 days, put back one, empty the list.
- 1178–1185: health check also lists duplicates, future dates, stale bills, goals with no plan, invoices without number or overpaid, negative stock, settled debts. Nothing is changed automatically.
- 1479–1480: focus moves to the new page and its name is announced.
- 1702: CSV exports that were missing the spreadsheet-formula guard now have it.
- 1720: warns when a note looks like a one-time code.
- 1844: bank files separated by semicolons or tabs import.

## Third list (IDEAS-1000-V3, numbers 2001–3000)
Built so far: 2076–2092 a "Close the month" checklist on the Monthly report. Some steps check themselves (income logged, entries in Other, overdue bills, recent backup), the rest you tick, plus a one-line note per month. Everything else on the list is still open.
Also built: 2776–2781, 2798 a "Next 90 days" plan on the Bills page. It lists every bill and loan EMI due, adds the salary you type, and warns on the first day your money would run short.
Also built: 2310, 2326 (part) "Where things are" list on the Household page: what exists, where to find it, who knows, downloadable as text. It refuses passwords, PINs and card numbers.
Also built: 2376–2377, 2383 (part), 2390, 2395 (part), 2394 "Trip budget" on the Household page: tag spending #goa in the Money log, set dates and a budget, see spent, left, today's limit and the pace-based total.
Also built: 2566–2568 "Cash envelopes" on the Budget vs actual page: a monthly amount per envelope, spends and top-ups, and a low/empty/over warning. Full test run before this: 216 desktop and 168 phone tests passed.
