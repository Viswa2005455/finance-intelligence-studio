# 500 ways to improve Finlight

These cover the app (frontend in `frontend/`) and the one-page marketing site (`site/index.html`).
They skip what batches 1–28 already built. Tags:
- **[free]** needs nothing outside this computer and browser.
- **[service]** needs an outside service or account, which breaks the "no paid plans, local only" rule unless a free tier is chosen. These are listed so the option is known, not as a plan.
- **[deferred]** you already put this off (Render hosting, phone HTTPS, sync, offline mode, encryption).

Everything without a tag is [free].

---

## 1. First visit and onboarding (1–20)
1. A 60-second "first five minutes" tour that points at the menu, the search box and the Today page.
2. A starter question: "What do you want to do first?" (track spending, pay bills on time, save for something, run a shop) that opens the right page.
3. Fill the app with clearly marked sample data, with one button to remove all of it.
4. A checklist on Today: add 5 Money log entries, set 1 budget, add 1 bill, add 1 goal.
5. Pick currency, country and start of tax year on first visit instead of in Settings.
6. Remember the last page opened and offer "Carry on where you left off".
7. Show "New since your last visit" for pages added after the user last came.
8. A one-screen glossary of words used across the app (net worth, accrual, instalment).
9. Short "Why this matters" lines on empty pages instead of blank tables.
10. Example values greyed in every empty number box.
11. A "Show me an example" button on complex tools that fills the form.
12. An optional "simple mode" that hides advanced pages from the menu.
13. Let the user choose which menu groups to see (personal, shop, freelancer, student).
14. Ask once whether the user is in India or elsewhere, and adjust wording (lakh/crore vs million).
15. A printable one-page "How to use Finlight" sheet.
16. A friendly welcome back message with yesterday's spending if any.
17. Keyboard shortcut list shown with `?`.
18. A reset-tour button in Settings.
19. A 3-step setup for shop owners: shop name, usual expenses, opening cash.
20. A 3-step setup for freelancers: rate, usual clients, tax set-aside percent.

## 2. Money log (21–45)
21. Split one entry across categories (a supermarket bill: food + household).
22. Recurring entries that add themselves each month (salary, rent) with a skip button.
23. Quick-add buttons for your 5 most common entries.
24. Remember amounts per note ("Tea" usually 20).
25. Voice entry using the browser's speech recognition where available ("spent 200 on petrol").
26. Paste a bank SMS and read the amount, merchant and date from it.
27. Accounts inside the log (cash, bank, card, UPI wallet) with a running balance each.
28. Transfers between accounts that are not counted as spending.
29. Custom categories and sub-categories.
30. Colour and icon per category.
31. Bulk edit: select rows and change category or tag.
32. Bulk delete with undo.
33. Find likely duplicates (same amount and note within 2 days).
34. Mark an entry as "reimbursable" and track whether it was paid back.
35. Attach a photo of the receipt, stored on the device.
36. Sort by amount, date or category.
37. Show a running balance column.
38. A calendar view of the month with spending per day.
39. A weekly view, not only monthly.
40. "No-spend day" markers and a streak.
41. Rules: "a note containing Swiggy is always Food".
42. Import more bank file formats (Excel, OFX, QIF).
43. A column-mapping screen for unknown CSV files, saved per bank.
44. Show what an import will add before it is applied, with undo.
45. Export one month or one tag only.

## 3. Budgets (46–65)
46. Budgets that roll unused money into next month.
47. Zero-based budgeting: give every rupee of income a job.
48. 50/30/20 starter budget from income.
49. Weekly budgets for food or fuel.
50. Budgets per tag (a trip budget).
51. Warn at 80% of a budget, on Today.
52. Show "safe to spend per day" for the rest of the month.
53. Copy last month's budgets.
54. Suggest budgets from the last 3 months' average.
55. Yearly budgets for things like insurance and school fees.
56. Envelope view: cards per category that empty as you spend.
57. A budget history chart: limit vs spent for 12 months.
58. Mark a category as fixed or flexible.
59. Separate budgets per family member.
60. A "fun money" allowance per person.
61. Pause a budget for a month.
62. Notes on each budget explaining the reason.
63. Show which entries pushed a budget over.
64. Projection: at this pace you will spend X by month end.
65. Budget templates for students, couples, families and shops.

## 4. Bills and subscriptions (66–85)
66. Find subscriptions automatically from repeating Money log entries and offer to add them as bills.
67. A yearly cost view of all subscriptions.
68. A "cancel list" for subscriptions you mean to drop.
69. Price-rise detection when a repeating bill goes up.
70. Bills that change amount each month (electricity) with an estimate from past ones.
71. Due-date clashes: several bills in the same week.
72. A payday-aware bill calendar.
73. Snooze a bill reminder.
74. Mark a bill as autopay so it is logged on the date without a click.
75. Late-fee notes per bill.
76. Bill split between flatmates, linked to Shared expenses.
77. Free trial end dates.
78. Warranty expiry dates for purchases.
79. Insurance renewal dates with the policy number noted.
80. Vehicle papers: insurance, pollution certificate, service due.
81. Rent agreement renewal and deposit tracking.
82. Download all bill dates as one calendar file (some exist; add yearly and quarterly).
83. Bills grouped by account they are paid from.
84. A monthly bill total vs income percentage.
85. "Bills paid this month" checklist.

## 5. Savings goals (86–100)
86. Goal photos for motivation, stored locally.
87. Shared family goals with each person's contribution.
88. Link a goal to a real account balance typed in.
89. Round-up savings: suggest putting the spare change from each spend into a goal.
90. A "save the difference" button when you spend less than budget.
91. Goal templates: wedding, house deposit, child education, car, gadget.
92. Inflation-adjusted targets for far-off goals.
93. Withdrawals from a goal, with a reason.
94. Archive reached goals and show a trophy shelf.
95. A goal timeline chart.
96. Rename goals and change targets with history kept.
97. Recurring monthly deposit reminder on Today.
98. "What should I cut to reach this sooner?" using top categories.
99. Export a goal's history as CSV.
100. Goal priority suggestions: emergency fund first.

## 6. Invoices, shops and freelancers (101–130)
101. Line items with quantity, rate and discount.
102. Tax lines (GST or VAT) with a rate you type.
103. A product and service list to pick from.
104. Customer list with phone, email and address.
105. Quotes that turn into invoices.
106. Credit notes for returns.
107. Partial delivery and partial billing.
108. Due-date terms per customer.
109. Customer statement of account for a date range.
110. A WhatsApp share link with the reminder text prefilled.
111. UPI QR code on printed invoices from a UPI ID you type (generated on the device).
112. Your logo on printed invoices, stored locally.
113. Invoice number series per year.
114. Expenses linked to a client or project for profit per job.
115. Time tracking with an hourly rate, turned into an invoice.
116. A mileage log per client.
117. Retainer tracking: hours used vs paid.
118. Supplier bills (money you owe), the mirror of invoices.
119. Stock list with quantities and reorder levels.
120. Daily sales register for a shop.
121. Cash drawer count at day end vs expected.
122. Udhaar/credit book: who owes the shop small amounts.
123. Profit per product from cost and price.
124. Discount impact calculator.
125. Price list printout.
126. Staff salary and advance tracking.
127. Simple payroll slip print.
128. Monthly sales vs last year chart.
129. Best-selling day of the week.
130. A shop health score from margin, cash and dues.

## 7. Tax (131–150)
131. India old vs new regime comparison with the user's own figures.
132. Salary slip breakdown: basic, HRA, allowances.
133. HRA exemption calculator.
134. Capital gains notes for shares and mutual funds (short vs long term).
135. TDS tracker: deducted vs credited.
136. Advance tax reminders on Today from the instalment planner.
137. A form-filling helper that lists where each figure goes (no filing, just a map).
138. Freelancer presumptive income estimate (marked as an estimate, rules vary).
139. GST payable estimate from invoices and supplier bills.
140. Tax set-aside: put X% of each income entry aside automatically.
141. Year-end pack: one ZIP of all CSVs for the accountant.
142. Reminder of last date for proofs to employer.
143. Compare tax this year vs last year.
144. Other countries' rules in World tax kept up to date with a "last checked" date.
145. Clear warnings when a rule might be out of date.
146. Donations list with receipt status.
147. Rent receipts generator for HRA (from the user's own details).
148. Medical insurance for parents noted separately.
149. Tax calendar for the whole year.
150. A plain-language explainer on each deduction type.

## 8. Investments and net worth (151–175)
151. Holdings list: shares, mutual funds, gold, FDs with units and buy price.
152. Manual price updates with a "last updated" date.
153. Asset allocation pie with a target mix.
154. Rebalancing suggestion in amounts.
155. SIP tracker with expected value.
156. FD maturity dates and interest on Today.
157. Gold holdings in grams.
158. Property values with the date of the estimate.
159. Loans as liabilities linked to Borrowing tools.
160. Net worth goal (first 10 lakh).
161. XIRR on a list of dated cash flows.
162. Dividend log.
163. Emergency fund months covered on Net worth.
164. Liquid vs locked money split.
165. Insurance cover vs need gap.
166. Retirement number estimate with assumptions shown.
167. PF and PPF balance tracking.
168. Nominee list per account (names only, no account numbers).
169. Charts of net worth per category over time.
170. Currency holdings with a typed exchange rate.
171. Crypto holdings kept as manual values only.
172. Fees paid on investments in a year.
173. Expense ratio comparison for funds you type.
174. "If you had invested this spending" illustration, clearly marked as hypothetical.
175. Live prices **[service]** from a free price feed, optional.

## 9. Debt and loans (176–190)
176. Debt list with interest rate and minimum payment.
177. Snowball vs avalanche plan side by side.
178. Debt-free date and countdown.
179. Prepayment savings calculator per loan.
180. Credit card statement cycle and interest-free days.
181. Card utilisation percentage.
182. Buy-now-pay-later tracker.
183. Money lent to friends with reminders.
184. Money borrowed from friends.
185. Gold loan tracker.
186. EMI calendar on Today.
187. Refinancing comparison.
188. Interest paid this year summary.
189. Loan document checklist.
190. A gentle warning when EMIs exceed 40% of income.

## 10. Family and household (191–210)
191. Profiles for each family member on one device.
192. Kids' pocket money and savings jar.
193. Chores-to-money tracker for kids.
194. School fees schedule.
195. Household groceries list with price memory.
196. Price comparison between shops for common items.
197. Gas cylinder booking dates.
198. Maid and driver salary and leave tracking.
199. Festival and wedding budget planner.
200. Gift tracker: given and received.
201. Elder care costs and medicines schedule.
202. Medical history costs per person.
203. Pet costs.
204. Vehicle fuel log with mileage per litre.
205. Home maintenance log.
206. Appliance purchase and warranty list.
207. Family meeting summary printout for the month.
208. Couples view: yours, mine, ours.
209. Allowance for each partner.
210. Household inventory for insurance claims.

## 11. Reports and charts (211–235)
211. Year-in-review page (like a wrapped summary) from the Money log.
212. Sankey chart from income to categories.
213. Heatmap calendar of spending.
214. Category trend lines over 12 months.
215. Income sources chart.
216. Savings rate trend.
217. Compare any two months side by side.
218. Compare any two years.
219. Custom date-range reports.
220. Reports per tag or per person.
221. A printable PDF report with charts (print styles improved).
222. Dark mode friendly charts.
223. Accessible data tables next to every chart.
224. Chart download as PNG everywhere.
225. A "biggest changes" alert list.
226. Spending by merchant, from notes.
227. Average daily spend by month.
228. Weekend vs weekday spending.
229. Percent of income for each category.
230. Forecast next month's spending from the last 6.
231. Cash-flow forecast from bills, income and goals.
232. Lowest-balance-day prediction.
233. Report scheduling reminder on the 1st of the month.
234. Report themes (simple, detailed).
235. Share a report as an image.

## 12. Today page and alerts (236–250)
236. Morning summary: due today, spent yesterday, budget left.
237. Evening "log today's spending?" nudge.
238. Dismiss or snooze each alert.
239. Alert settings per type.
240. Browser notifications when the tab is open (with permission).
241. Weekly digest card on Mondays.
242. Celebrate wins (goal milestones, no-spend days).
243. Count of unlogged days.
244. Links straight to fix each alert.
245. Priority order the user can change.
246. Alerts for unusual large spends.
247. Alerts for income not arriving on the expected day.
248. Low-balance warning per account.
249. Today widget layout choices.
250. A "nothing urgent" state that suggests one helpful task.

## 13. Search and navigation (251–270)
251. Global search across pages, tools and help text (extend Today's search).
252. Search results grouped by page.
253. Recent pages list.
254. Favourite pages pinned to the top of the menu.
255. Breadcrumbs on deep pages.
256. Back-to-top button on long pages.
257. Collapse menu groups and remember the choice.
258. Command palette actions ("add bill", "new invoice").
259. Shortcut to add a Money log entry from anywhere.
260. Deep links to tabs inside pages.
261. Fewer near-duplicate tools; merge overlapping calculators.
262. A sitemap page listing all 70+ pages with one line each.
263. Rename pages with clearer everyday words where needed.
264. Hide pages you never use.
265. Search inside each long table.
266. Remember filters per page.
267. Swipe between related pages on phone.
268. A "related pages" box at the end of each page.
269. Menu badges showing counts (3 bills due).
270. Faster lazy loading of heavy pages.

## 14. Phone experience (271–295)
271. Bigger "add entry" button fixed at the bottom on phone.
272. Number keypad that includes common amounts.
273. Pull-to-refresh style sync of storage between tabs.
274. Swipe a row left to delete, right to edit.
275. Long-press for row actions.
276. Bottom sheets instead of modals on phone.
277. One-thumb layout for the Money log.
278. Home-screen shortcuts (Add entry, Today) in the web manifest.
279. Share target: share a bank SMS or screenshot to Finlight **[deferred]** (needs installed PWA over HTTPS).
280. Offline use when installed **[deferred]**.
281. Haptic feedback on supported phones.
282. Reduced-motion respect everywhere.
283. Landscape layouts for tables.
284. Card view instead of wide tables on small screens.
285. Sticky table headers.
286. Faster first load on slow phones (code splitting audit).
287. Smaller bundle by removing unused libraries.
288. Font size setting.
289. High-contrast setting.
290. Test on small Android phones (360px) as well as iPhone.
291. Phone access over HTTPS on the local network **[deferred]**.
292. QR code on the PC screen to open the phone link.
293. Avoid pop-up windows on phone (print preview inline).
294. Save files on phone with clear messages where they went.
295. Keep the keyboard from covering inputs.

## 15. Data safety and privacy (296–320)
296. Automatic local backup reminder every week.
297. Backup includes everything from every page (audit all keys).
298. Restore preview: what will be replaced.
299. Restore only one page's data.
300. Versioned backups with dates.
301. Warn before the browser storage fills.
302. Show storage used per page.
303. Detect when browser data was cleared and offer restore.
304. App lock with a PIN on the device **[deferred]** (encryption).
305. Encrypted storage at rest **[deferred]**.
306. Hide amounts mode for use in public.
307. Blur amounts until tapped.
308. Auto-lock after inactivity.
309. Clear privacy page: what is stored, where, and that nothing is sent.
310. Remove any third-party requests from the build (audit).
311. Content Security Policy headers for the hosted build.
312. Export all data as one readable JSON and as CSVs.
313. Delete one page's data with a confirm.
314. A data health check: broken entries, missing dates.
315. Schema version per key with migrations (some exist; make it uniform).
316. Sync between phone and PC **[deferred]**.
317. Optional cloud backup to the user's own Google Drive **[service]** **[deferred]**.
318. Undo history for the last 20 changes per page.
319. Read-only "accountant view" export.
320. Never store card numbers or passwords; add warnings if someone types one in a note.

## 16. Accessibility (321–340)
321. Full keyboard path through every page, checked with a test.
322. Run axe accessibility checks in the e2e tests.
323. Visible focus rings everywhere.
324. Screen-reader labels on every icon button (audit).
325. Text alternatives for all charts.
326. Colour is never the only signal (add icons to red/green).
327. Contrast check on badges and faint text.
328. Live regions announce added entries and errors.
329. Error messages tied to the input they belong to.
330. Larger tap targets on small buttons.
331. Skip-to-content link.
332. Headings in order on every page.
333. Language attribute switches with the chosen language.
334. Right-to-left polish beyond Arabic layout.
335. Dyslexia-friendly font option.
336. Read-aloud button for summaries using the browser's speech.
337. Simple-language toggle for explanations.
338. Avoid timeouts that hide messages too fast.
339. Pause animations.
340. Accessibility statement page.

## 17. Languages (341–355)
341. Translate the newest pages fully (Today, Goals, Invoices etc. have names only).
342. Translate error messages and empty states.
343. Number formatting per language (Indian grouping).
344. Dates in the local format.
345. More Indian languages: Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia.
346. Let users report a bad translation from the page.
347. Keep translations in separate files per language for easier review.
348. Pseudo-language test to find untranslated text.
349. Currency words in reports ("one thousand rupees").
350. Category names translated.
351. Voice entry in the chosen language where the browser supports it.
352. Printed invoices in the customer's language.
353. Reminders in the customer's language.
354. A translation coverage percentage per language in Settings.
355. Right-to-left charts.

## 18. Learning and guidance (356–375)
356. Short lessons tied to the user's own data ("your savings rate is 12%; here is what that means").
357. Quiz topics on budgeting, debt, tax and investing (extend Practice).
358. A 30-day money challenge with daily tasks.
359. Explainers for every calculator's formula (Methodology page links).
360. "Myths and facts" cards.
361. Scam awareness tips (UPI fraud, fake loan apps).
362. Glossary hover on hard words.
363. A first-salary guide.
364. A first-job tax guide.
365. Small business basics guide.
366. Kids' money lessons.
367. Retirement basics.
368. Insurance basics.
369. Credit score basics (no score lookup).
370. Printable worksheets.
371. Progress badges for lessons finished.
372. Sources and "last checked" dates on every factual claim.
373. A "not financial advice" line where advice-like text appears.
374. Ask-a-question box that searches the help text locally.
375. Video links to free public lessons **[service]**.

## 19. Design and look (376–400)
376. A consistent spacing and type scale audit.
377. One chart style across all pages.
378. Fewer colours; one accent.
379. Illustrations for empty states.
380. Clear primary button on each card.
381. Better dark mode contrast on tables.
382. Theme choices (light, dark, sepia, high contrast).
383. Compact vs comfortable density setting.
384. Animated number changes on KPIs (respect reduced motion).
385. Skeleton loaders instead of blank space.
386. Consistent icons for the same action across pages.
387. Page headers with a short "what you can do here" line (most have it; finish the rest).
388. Card ordering by importance on each page.
389. Clear difference between estimates and facts (a badge).
390. Print styles for every page, not only reports.
391. Favicon and app icon refresh.
392. Brand colours documented in one place.
393. Logo on printed documents.
394. Consistent date pickers.
395. Consistent money input with currency symbol.
396. Tooltips on truncated text.
397. Better table zebra striping and row hover.
398. Status badges with consistent wording.
399. Remove visual clutter on the dashboard.
400. A design review pass on the 10 most used pages.

## 20. Speed and quality (401–425)
401. Measure load time per page and set a budget.
402. Split the large pages into smaller chunks.
403. Memoise heavy calculations on big logs.
404. Virtualise long tables (thousands of entries).
405. Debounce saving to storage while typing.
406. Test with 10,000 Money log entries.
407. Remove unused code and dead pages.
408. Type every persisted key in one registry.
409. One shared date helper instead of copies per lib.
410. One shared money rounding helper.
411. Lint rule against duplicate helpers.
412. Unit test coverage target per lib file.
413. Run the phone tests in parallel to cut 11 minutes down.
414. Visual regression screenshots for key pages.
415. Error boundary on each page with a "report" copy button.
416. Log client errors to a local list the user can export.
417. Check bundle size in CI.
418. Lighthouse checks in CI.
419. Upgrade dependencies monthly.
420. Security audit of dependencies.
421. Strict TypeScript settings everywhere.
422. Consistent file naming.
423. README for each lib.
424. Architecture notes for future contributors.
425. Changelog page inside the app.

## 21. Backend and API (426–440)
426. Health page showing backend status in the app.
427. Clear message when the backend is off, with what still works.
428. Move pure calculations to the frontend so more works without the backend.
429. Rate limiting on the API for when it is hosted.
430. Input validation messages that match the frontend.
431. API versioning.
432. Backend tests for every route.
433. Structured logs.
434. Docker setup for one-command local start.
435. A start script that opens both servers and prints the phone link.
436. Hosting on Render's free tier **[deferred]** **[service]**.
437. HTTPS for the hosted version **[deferred]**.
438. Backups of any server-side data.
439. Remove unused backend routes.
440. OpenAPI docs page linked from Settings.

## 22. Marketing site `site/index.html` (441–465)
441. A clear headline saying who it is for and what it does in one line.
442. Screenshots of the real app on phone and PC.
443. A short demo video or GIF.
444. "Your data stays on your device" as a main point.
445. A feature list grouped by person (family, shop, freelancer).
446. A "try it now" button that opens the app with sample data.
447. A pricing line: free.
448. FAQ section.
449. Privacy policy page.
450. Terms page.
451. Contact or feedback link.
452. Fast load: compress images, no heavy scripts.
453. SEO title, description and social preview image.
454. Structured data for a software application.
455. Mobile layout check.
456. Accessibility check on the site.
457. A languages section.
458. A comparison with spreadsheets.
459. Testimonials once real users exist (never invented).
460. A changelog or "what's new" section.
461. A newsletter signup **[service]**.
462. Analytics that respect privacy **[service]**, or none.
463. Domain name **[service]**.
464. Blog with money tips **[service]** for hosting.
465. Link to the source code if it becomes open source.

## 23. Trust and honesty (466–480)
466. Show the formula behind every result.
467. Show assumptions next to every projection.
468. Mark tax rules with the year they apply to.
469. Round consistently and say how.
470. Never show invented data as real.
471. Show when a figure is an estimate.
472. Link to official sources for tax rules.
473. Explain what the app does not do (no bank login, no trading).
474. A "check this with a professional" note on tax and legal tools.
475. Show units on every number.
476. Warn when a calculation uses too little data.
477. Explain why an alert appeared.
478. Let the user correct a guessed category and learn from it.
479. Version number and build date in Settings.
480. A known-issues list.

## 24. Engagement without pressure (481–490)
481. Streaks for logging that can be paused without guilt.
482. Monthly review ritual page: 5 questions.
483. Reflection notes per month.
484. Personal money rules the user writes ("no shopping after 10pm").
485. Wishlist with a 30-day wait before buying.
486. "Cost in hours of work" shown on big purchases.
487. Celebrate debt payoff.
488. Yearly goals page.
489. Gentle tone in all warnings.
490. No dark patterns, ever: easy to turn every nudge off.

## 25. Bigger ideas needing outside services (491–500)
491. Bank account linking through an account aggregator **[service]**.
492. Automatic UPI transaction import **[service]**.
493. Live stock and fund prices **[service]**.
494. Live currency rates **[service]**.
495. Email or SMS reminders to customers **[service]**.
496. WhatsApp business messages **[service]**.
497. Cloud sync between devices **[service]** **[deferred]**.
498. Shared household accounts across phones **[service]** **[deferred]**.
499. Receipt reading with a cloud OCR model **[service]** (on-device OCR already exists).
500. An AI assistant that answers questions about your own data **[service]**, opt-in and clearly labelled.
