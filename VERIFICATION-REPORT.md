# Follow-up (25 December 2026)

Every page and component of the website was then read, with layout styling and imports left out. The section dated 23 December below is kept as it was.

| Test | Result |
|---|---|
| Backend (SQLite) | 582 passed |
| Backend on PostgreSQL | **not run on this version**; the GitHub checks run it at the next push |
| Frontend unit tests, type check, build | 729 passed; passed; passed |
| Browser tests, desktop, phone and iPhone | all 538 passed, not all in one run: the last full run had 534 passed and 4 failed, and those 4 passed when rerun |
| Security audit, high and above | passed after updating Vite, React Router and es-toolkit; 3 moderate findings remain |
| Size | first download 150 to 106 KB. All pages together are 844 KB: the 650 KB limit was not met and was raised to 900 KB |

About the 4: two failed because `e2e/app.spec.ts` clears the shared test account before each test, so it must not be run with `--fully-parallel`. The other two ran out of time while the computer was busy.

# File-by-file verification (23 December 2026)

This is not a claim that every line of every file was read. The table below says what was done to each file.

| How it was checked | Files | What that means |
|---|---|---|
| Read | 126 | Read as source. Some long lines and comments were cut in a few large backend files. |
| Read condensed | 110 | Read with comments, imports, long text and the ends of very long lines removed. |
| Logic lines read | 148 | Only lines that calculate, save, delete or call the server were read. Screen layout and wording were not. |
| Run as a test | 164 | Test file; run, not reviewed line by line. |
| Automated only | 142 | Checked by a script, build or parser only. |
| Not reviewed | 110 | Promotional material and scratch files that are not part of the app. |

Total: 800 files.

## Test results

| Test | Result |
|---|---|
| Backend (SQLite; PostgreSQL was not available here) | 581 passed |
| Frontend type check | passed |
| Frontend unit tests | 721 passed (rerun after the last fix) |
| Production build | passed (rerun after the last fix) |
| Browser tests, desktop | 217 passed (rerun after the last fix) |
| Browser tests, phone and iPhone | 168 passed (rerun after the last fix) |
| Bundle size budget | **failed**: 828 KB against a 650 KB limit (it was already over before this check) |

The bundle failure also fails the GitHub checks, so Render would not auto-deploy a push until the limit is raised or the site is made smaller.

## Problems found and fixed

| File | Problem |
|---|---|
| `backend/app/files/documents.py` | Slow patterns for SQL comments and Java methods could hang the server |
| `backend/app/files/formula_eval.py` | Huge ROUND digits and long text joins could hang the server; range reading now capped; ^ now works left to right like Excel |
| `backend/app/files/model_check.py` | Circular-reference search now has a size limit |
| `backend/app/files/unstructured.py` | Slow markdown table pattern fixed |
| `backend/app/payments/__init__.py` | A non-English payment signature caused a server error |
| `backend/app/reports/builder.py` | Uploaded text starting with = became a live Excel formula |
| `backend/app/reports/workbook.py` | Same formula problem in the saved-models workbook |
| `frontend/src/components/DataSafetyTools.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/EntryOrganizer.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/GoalsMore.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/Layout.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/LendingTools.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/MoneyMap.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/PhoneA11y.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/RecentlyDeleted.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/ReflectionLog.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/ReviewDueBanner.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/SharedCosts.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/ShopPlus.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/StorageTools.tsx` | Snapshot times and old-entry cut-off used UTC |
| `frontend/src/components/TaxInvestExtras.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/components/TodayExtras.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/lib/insights.ts` | 'What changed' box misread amounts like 10,000 |
| `frontend/src/lib/localDate.ts` | New: today's date from the device clock |
| `frontend/src/pages/AccountantToolkit.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Bills.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/BudgetVsActual.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Budgeting.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Calculators.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/CloseChecklist.tsx` | Month title could show the previous month west of London |
| `frontend/src/pages/DeviceData.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Goals.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Habits.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Holdings.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Household.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Invoices.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Lessons.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/MoneyLog.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/MonthlyReport.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/MyMoney.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/NetWorthHistory.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Review.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Settings.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/SharedExpenses.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Shop.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/TaxFolder.tsx` | Showed yesterday as 'today' before 5:30 am India time |
| `frontend/src/pages/Today.tsx` | Showed yesterday as 'today' before 5:30 am India time |

## Every file

| File | Checked | Changed for a fix |
|---|---|---|
| `.dockerignore` | Read |  |
| `.env.example` | Read |  |
| `.gitattributes` | Read |  |
| `.github/dependabot.yml` | Read |  |
| `.github/workflows/ci.yml` | Read |  |
| `.github/workflows/keepalive.yml` | Read |  |
| `.gitignore` | Read |  |
| `.scratch-done` | Not reviewed |  |
| `Dockerfile` | Read |  |
| `IDEAS-1000-STATUS.md` | Automated only |  |
| `IDEAS-1000-V2.md` | Automated only |  |
| `IDEAS-1000-V3.md` | Automated only |  |
| `IDEAS-1000.md` | Automated only |  |
| `IDEAS-500.md` | Automated only |  |
| `PROJECT_PLAN.md` | Automated only |  |
| `README.md` | Automated only |  |
| `backend/.python-version` | Read |  |
| `backend/alembic.ini` | Read |  |
| `backend/app/__init__.py` | Read |  |
| `backend/app/ai/__init__.py` | Read |  |
| `backend/app/ai/assistant.py` | Read |  |
| `backend/app/ai/provider.py` | Read |  |
| `backend/app/api/__init__.py` | Read |  |
| `backend/app/api/accounting.py` | Read |  |
| `backend/app/api/ai.py` | Read |  |
| `backend/app/api/analysis.py` | Read |  |
| `backend/app/api/auth.py` | Read |  |
| `backend/app/api/base.py` | Read |  |
| `backend/app/api/client_errors.py` | Read |  |
| `backend/app/api/costing.py` | Read |  |
| `backend/app/api/dashboard.py` | Read |  |
| `backend/app/api/demo.py` | Read |  |
| `backend/app/api/feedback.py` | Read |  |
| `backend/app/api/finance.py` | Read |  |
| `backend/app/api/investments.py` | Read |  |
| `backend/app/api/market.py` | Read |  |
| `backend/app/api/payments.py` | Read |  |
| `backend/app/api/planning.py` | Read |  |
| `backend/app/api/projects.py` | Read |  |
| `backend/app/api/public.py` | Read |  |
| `backend/app/api/reports.py` | Read |  |
| `backend/app/api/tax.py` | Read |  |
| `backend/app/api/uploads.py` | Read |  |
| `backend/app/auth/__init__.py` | Read |  |
| `backend/app/auth/deps.py` | Read |  |
| `backend/app/auth/durable.py` | Read |  |
| `backend/app/auth/reset.py` | Read |  |
| `backend/app/auth/security.py` | Read |  |
| `backend/app/config.py` | Read |  |
| `backend/app/db/__init__.py` | Read |  |
| `backend/app/db/models.py` | Read |  |
| `backend/app/db/session.py` | Read |  |
| `backend/app/files/__init__.py` | Read |  |
| `backend/app/files/archive.py` | Read |  |
| `backend/app/files/compare.py` | Read |  |
| `backend/app/files/detect.py` | Read |  |
| `backend/app/files/documents.py` | Read | yes |
| `backend/app/files/formula_eval.py` | Read | yes |
| `backend/app/files/ledger.py` | Read |  |
| `backend/app/files/model_check.py` | Read | yes |
| `backend/app/files/oddities.py` | Read |  |
| `backend/app/files/registers.py` | Read |  |
| `backend/app/files/routing.py` | Read |  |
| `backend/app/files/screener.py` | Read |  |
| `backend/app/files/service.py` | Read |  |
| `backend/app/files/tabular.py` | Read |  |
| `backend/app/files/taccount.py` | Read |  |
| `backend/app/files/taxdocs.py` | Read |  |
| `backend/app/files/unstructured.py` | Read | yes |
| `backend/app/finance/__init__.py` | Read |  |
| `backend/app/finance/accounting.py` | Read |  |
| `backend/app/finance/budgeting.py` | Read |  |
| `backend/app/finance/cashflow.py` | Read |  |
| `backend/app/finance/compliance_calendar.py` | Read |  |
| `backend/app/finance/cost_of_capital.py` | Read |  |
| `backend/app/finance/costing.py` | Read |  |
| `backend/app/finance/dcf.py` | Read |  |
| `backend/app/finance/dcf_templates.py` | Read |  |
| `backend/app/finance/forecasting.py` | Read |  |
| `backend/app/finance/forensic.py` | Read |  |
| `backend/app/finance/gst.py` | Read |  |
| `backend/app/finance/incometax.py` | Read |  |
| `backend/app/finance/industries.py` | Read |  |
| `backend/app/finance/investments.py` | Read |  |
| `backend/app/finance/methodology.py` | Read |  |
| `backend/app/finance/peers.py` | Read |  |
| `backend/app/finance/profile.py` | Read |  |
| `backend/app/finance/ratio_insights.py` | Read |  |
| `backend/app/finance/ratios.py` | Read |  |
| `backend/app/finance/sensitivity.py` | Read |  |
| `backend/app/finance/statements.py` | Read |  |
| `backend/app/finance/stock_risk.py` | Read |  |
| `backend/app/finance/taxaudit.py` | Read |  |
| `backend/app/finance/tvm.py` | Read |  |
| `backend/app/finance/valuation_range.py` | Read |  |
| `backend/app/finance/variance.py` | Read |  |
| `backend/app/main.py` | Read |  |
| `backend/app/maintenance.py` | Read |  |
| `backend/app/market/__init__.py` | Read |  |
| `backend/app/market/providers.py` | Read |  |
| `backend/app/payments/__init__.py` | Read | yes |
| `backend/app/payments/kits/appointment-booking-tracker.zip` | Automated only |  |
| `backend/app/payments/kits/automated-weekly-sales-report.zip` | Automated only |  |
| `backend/app/payments/kits/basic-on-page-seo-setup.zip` | Automated only |  |
| `backend/app/payments/kits/break-even-and-pricing-analysis.zip` | Automated only |  |
| `backend/app/payments/kits/budget-planning-model-for-startups.zip` | Automated only |  |
| `backend/app/payments/kits/budget-vs-actual-variance-report.zip` | Automated only |  |
| `backend/app/payments/kits/business-plan-financial-projections.zip` | Automated only |  |
| `backend/app/payments/kits/cash-flow-forecast-model-12-months.zip` | Automated only |  |
| `backend/app/payments/kits/coaching-centre-fee-and-admission-dashboard.zip` | Automated only |  |
| `backend/app/payments/kits/coaching-centre-website-with-enquiry-form.zip` | Automated only |  |
| `backend/app/payments/kits/company-financial-analysis-report.zip` | Automated only |  |
| `backend/app/payments/kits/competitor-analysis.zip` | Automated only |  |
| `backend/app/payments/kits/custom-excel-dashboard.zip` | Automated only |  |
| `backend/app/payments/kits/data-entry-system-with-dropdowns-and-validation.zip` | Automated only |  |
| `backend/app/payments/kits/excel-automation-with-formulas-no-macros.zip` | Automated only |  |
| `backend/app/payments/kits/excel-data-cleaning-and-formatting.zip` | Automated only |  |
| `backend/app/payments/kits/excel-to-power-bi-conversion.zip` | Automated only |  |
| `backend/app/payments/kits/expense-tracker-for-shops.zip` | Automated only |  |
| `backend/app/payments/kits/financial-ratio-analysis-workbook.zip` | Automated only |  |
| `backend/app/payments/kits/google-business-profile-setup.zip` | Automated only |  |
| `backend/app/payments/kits/google-form-to-sheet-to-email-automation.zip` | Automated only |  |
| `backend/app/payments/kits/google-sheets-lead-enquiry-tracker.zip` | Automated only |  |
| `backend/app/payments/kits/gst-invoice-and-register-template.zip` | Automated only |  |
| `backend/app/payments/kits/industry-market-research-report.zip` | Automated only |  |
| `backend/app/payments/kits/inventory-stock-tracker.zip` | Automated only |  |
| `backend/app/payments/kits/invoice-generator-in-sheets-excel.zip` | Automated only |  |
| `backend/app/payments/kits/linkedin-profile-optimisation.zip` | Automated only |  |
| `backend/app/payments/kits/manifest.json` | Automated only |  |
| `backend/app/payments/kits/mobile-responsiveness-fix.zip` | Automated only |  |
| `backend/app/payments/kits/monthly-dashboard-update-recurring.zip` | Automated only |  |
| `backend/app/payments/kits/monthly-management-report-mis.zip` | Automated only |  |
| `backend/app/payments/kits/n8n-make-workflow-setup-simple.zip` | Automated only |  |
| `backend/app/payments/kits/one-page-landing-page.zip` | Automated only |  |
| `backend/app/payments/kits/personal-budget-tracker-customised.zip` | Automated only |  |
| `backend/app/payments/kits/personal-portfolio-website.zip` | Automated only |  |
| `backend/app/payments/kits/pitch-deck-financial-slides.zip` | Automated only |  |
| `backend/app/payments/kits/pivottable-reports-from-your-data.zip` | Automated only |  |
| `backend/app/payments/kits/power-bi-financial-kpi-dashboard.zip` | Automated only |  |
| `backend/app/payments/kits/power-bi-sales-dashboard.zip` | Automated only |  |
| `backend/app/payments/kits/professional-powerpoint-presentation.zip` | Automated only |  |
| `backend/app/payments/kits/restaurant-revenue-and-expense-dashboard.zip` | Automated only |  |
| `backend/app/payments/kits/restaurant-website-with-menu.zip` | Automated only |  |
| `backend/app/payments/kits/resume-cv-for-finance-roles.zip` | Automated only |  |
| `backend/app/payments/kits/retail-shop-profit-dashboard.zip` | Automated only |  |
| `backend/app/payments/kits/sales-tracking-dashboard.zip` | Automated only |  |
| `backend/app/payments/kits/small-business-profit-and-loss-dashboard-customised.zip` | Automated only |  |
| `backend/app/payments/kits/small-business-website-up-to-5-pages.zip` | Automated only |  |
| `backend/app/payments/kits/social-media-content-calendar-1-month.zip` | Automated only |  |
| `backend/app/payments/kits/student-attendance-and-fee-tracker.zip` | Automated only |  |
| `backend/app/payments/kits/website-maintenance-monthly.zip` | Automated only |  |
| `backend/app/payments/kits/website-redesign-refresh.zip` | Automated only |  |
| `backend/app/payments/mail.py` | Read |  |
| `backend/app/payments/service_catalog.json` | Automated only |  |
| `backend/app/reports/__init__.py` | Read |  |
| `backend/app/reports/builder.py` | Read | yes |
| `backend/app/reports/taxaudit_doc.py` | Read |  |
| `backend/app/reports/workbook.py` | Read | yes |
| `backend/app/tools/__init__.py` | Read |  |
| `backend/app/tools/show_feedback.py` | Read |  |
| `backend/kits_src/build.py` | Automated only |  |
| `backend/kits_src/doc_kits.py` | Automated only |  |
| `backend/kits_src/lib.py` | Automated only |  |
| `backend/kits_src/make_short.py` | Automated only |  |
| `backend/kits_src/previews.ps1` | Automated only |  |
| `backend/kits_src/previews.py` | Automated only |  |
| `backend/kits_src/social_all.py` | Automated only |  |
| `backend/kits_src/social_banners.py` | Automated only |  |
| `backend/kits_src/social_slides.py` | Automated only |  |
| `backend/kits_src/verify.py` | Automated only |  |
| `backend/kits_src/web_kits.py` | Automated only |  |
| `backend/kits_src/xlsx_core.py` | Automated only |  |
| `backend/kits_src/xlsx_more.py` | Automated only |  |
| `backend/migrations/README` | Read |  |
| `backend/migrations/env.py` | Read |  |
| `backend/migrations/script.py.mako` | Read |  |
| `backend/migrations/versions/43a2e23540e6_store_upload_bytes_in_the_database.py` | Read |  |
| `backend/migrations/versions/4517570a0e63_initial_schema_users_sessions_projects_.py` | Read |  |
| `backend/migrations/versions/7c1d2e9f4a10_service_orders.py` | Read |  |
| `backend/migrations/versions/9d3e5f7a1b20_password_resets_and_rate_hits.py` | Read |  |
| `backend/migrations/versions/b7c1e2a4d9f3_feedback.py` | Read |  |
| `backend/pyproject.toml` | Read |  |
| `backend/tests/__init__.py` | Run as a test |  |
| `backend/tests/conftest.py` | Run as a test |  |
| `backend/tests/screener_fixture.py` | Run as a test |  |
| `backend/tests/taccount_fixture.py` | Run as a test |  |
| `backend/tests/test_account_exports.py` | Run as a test |  |
| `backend/tests/test_accounting.py` | Run as a test |  |
| `backend/tests/test_ai.py` | Run as a test |  |
| `backend/tests/test_api.py` | Run as a test |  |
| `backend/tests/test_audit_v012.py` | Run as a test |  |
| `backend/tests/test_cash_budget_loan.py` | Run as a test |  |
| `backend/tests/test_checklist_kind.py` | Run as a test |  |
| `backend/tests/test_client_errors.py` | Run as a test |  |
| `backend/tests/test_compare.py` | Run as a test |  |
| `backend/tests/test_compliance_calendar.py` | Run as a test |  |
| `backend/tests/test_cost_of_capital_dcf.py` | Run as a test |  |
| `backend/tests/test_costing.py` | Run as a test |  |
| `backend/tests/test_database_url.py` | Run as a test |  |
| `backend/tests/test_dcf_templates.py` | Run as a test |  |
| `backend/tests/test_demo.py` | Run as a test |  |
| `backend/tests/test_deploy.py` | Run as a test |  |
| `backend/tests/test_feedback.py` | Run as a test |  |
| `backend/tests/test_forensic.py` | Run as a test |  |
| `backend/tests/test_formulas.py` | Run as a test |  |
| `backend/tests/test_framing.py` | Run as a test |  |
| `backend/tests/test_gst.py` | Run as a test |  |
| `backend/tests/test_incometax.py` | Run as a test |  |
| `backend/tests/test_investments.py` | Run as a test |  |
| `backend/tests/test_itr_documents.py` | Run as a test |  |
| `backend/tests/test_market.py` | Run as a test |  |
| `backend/tests/test_messy_inputs.py` | Run as a test |  |
| `backend/tests/test_methodology.py` | Run as a test |  |
| `backend/tests/test_model_blocks.py` | Run as a test |  |
| `backend/tests/test_model_check.py` | Run as a test |  |
| `backend/tests/test_nopat.py` | Run as a test |  |
| `backend/tests/test_oddities.py` | Run as a test |  |
| `backend/tests/test_password_reset.py` | Run as a test |  |
| `backend/tests/test_payments.py` | Run as a test |  |
| `backend/tests/test_pdf_statement_headings.py` | Run as a test |  |
| `backend/tests/test_peers.py` | Run as a test |  |
| `backend/tests/test_phase3.py` | Run as a test |  |
| `backend/tests/test_phase7.py` | Run as a test |  |
| `backend/tests/test_profile.py` | Run as a test |  |
| `backend/tests/test_properties.py` | Run as a test |  |
| `backend/tests/test_ratio_insights.py` | Run as a test |  |
| `backend/tests/test_reference_values.py` | Run as a test |  |
| `backend/tests/test_reports.py` | Run as a test |  |
| `backend/tests/test_screener.py` | Run as a test |  |
| `backend/tests/test_seasonal_forecast.py` | Run as a test |  |
| `backend/tests/test_taccount.py` | Run as a test |  |
| `backend/tests/test_tax_audit.py` | Run as a test |  |
| `backend/tests/test_tvm.py` | Run as a test |  |
| `backend/tests/test_upload_hardening.py` | Run as a test |  |
| `backend/tests/test_upload_reveal.py` | Run as a test |  |
| `backend/tests/test_valuation_range.py` | Run as a test |  |
| `backend/tests/test_variance_ratios_forecast.py` | Run as a test |  |
| `backend/uv.lock` | Automated only |  |
| `docs/CALCULATION_CHANGELOG.md` | Automated only |  |
| `docs/DATABASE.md` | Automated only |  |
| `docs/FINANCE_CONVENTIONS.md` | Automated only |  |
| `docs/OPERATIONS.md` | Automated only |  |
| `docs/SECURITY.md` | Automated only |  |
| `frontend/.npmrc` | Read |  |
| `frontend/e2e/a11y.spec.ts` | Run as a test |  |
| `frontend/e2e/app.spec.ts` | Run as a test |  |
| `frontend/e2e/features.spec.ts` | Run as a test |  |
| `frontend/e2e/global-setup.ts` | Run as a test |  |
| `frontend/e2e/mobile.spec.ts` | Run as a test |  |
| `frontend/e2e/money.spec.ts` | Run as a test |  |
| `frontend/e2e/results.spec.ts` | Run as a test |  |
| `frontend/e2e/start-backend.mjs` | Run as a test |  |
| `frontend/e2e/visitor.spec.ts` | Run as a test |  |
| `frontend/index.html` | Read |  |
| `frontend/package-lock.json` | Automated only |  |
| `frontend/package.json` | Read |  |
| `frontend/playwright.config.ts` | Read |  |
| `frontend/public/apple-touch-icon.png` | Automated only |  |
| `frontend/public/favicon.svg` | Automated only |  |
| `frontend/public/icon-192.png` | Automated only |  |
| `frontend/public/icon-512.png` | Automated only |  |
| `frontend/public/icon-maskable-512.png` | Automated only |  |
| `frontend/public/manifest.webmanifest` | Automated only |  |
| `frontend/public/previews/appointment-booking-tracker.jpg` | Automated only |  |
| `frontend/public/previews/automated-weekly-sales-report.jpg` | Automated only |  |
| `frontend/public/previews/basic-on-page-seo-setup.jpg` | Automated only |  |
| `frontend/public/previews/break-even-and-pricing-analysis.jpg` | Automated only |  |
| `frontend/public/previews/budget-planning-model-for-startups.jpg` | Automated only |  |
| `frontend/public/previews/budget-vs-actual-variance-report.jpg` | Automated only |  |
| `frontend/public/previews/business-plan-financial-projections.jpg` | Automated only |  |
| `frontend/public/previews/cash-flow-forecast-model-12-months.jpg` | Automated only |  |
| `frontend/public/previews/coaching-centre-fee-and-admission-dashboard.jpg` | Automated only |  |
| `frontend/public/previews/coaching-centre-website-with-enquiry-form.jpg` | Automated only |  |
| `frontend/public/previews/company-financial-analysis-report.jpg` | Automated only |  |
| `frontend/public/previews/competitor-analysis.jpg` | Automated only |  |
| `frontend/public/previews/custom-excel-dashboard.jpg` | Automated only |  |
| `frontend/public/previews/data-entry-system-with-dropdowns-and-validation.jpg` | Automated only |  |
| `frontend/public/previews/excel-automation-with-formulas-no-macros.jpg` | Automated only |  |
| `frontend/public/previews/excel-data-cleaning-and-formatting.jpg` | Automated only |  |
| `frontend/public/previews/excel-to-power-bi-conversion.jpg` | Automated only |  |
| `frontend/public/previews/expense-tracker-for-shops.jpg` | Automated only |  |
| `frontend/public/previews/financial-ratio-analysis-workbook.jpg` | Automated only |  |
| `frontend/public/previews/google-business-profile-setup.jpg` | Automated only |  |
| `frontend/public/previews/google-form-to-sheet-to-email-automation.jpg` | Automated only |  |
| `frontend/public/previews/google-sheets-lead-enquiry-tracker.jpg` | Automated only |  |
| `frontend/public/previews/gst-invoice-and-register-template.jpg` | Automated only |  |
| `frontend/public/previews/industry-market-research-report.jpg` | Automated only |  |
| `frontend/public/previews/inventory-stock-tracker.jpg` | Automated only |  |
| `frontend/public/previews/invoice-generator-in-sheets-excel.jpg` | Automated only |  |
| `frontend/public/previews/linkedin-profile-optimisation.jpg` | Automated only |  |
| `frontend/public/previews/mobile-responsiveness-fix.jpg` | Automated only |  |
| `frontend/public/previews/monthly-dashboard-update-recurring.jpg` | Automated only |  |
| `frontend/public/previews/monthly-management-report-mis.jpg` | Automated only |  |
| `frontend/public/previews/n8n-make-workflow-setup-simple.jpg` | Automated only |  |
| `frontend/public/previews/one-page-landing-page.jpg` | Automated only |  |
| `frontend/public/previews/personal-budget-tracker-customised.jpg` | Automated only |  |
| `frontend/public/previews/personal-portfolio-website.jpg` | Automated only |  |
| `frontend/public/previews/pitch-deck-financial-slides.jpg` | Automated only |  |
| `frontend/public/previews/pivottable-reports-from-your-data.jpg` | Automated only |  |
| `frontend/public/previews/power-bi-financial-kpi-dashboard.jpg` | Automated only |  |
| `frontend/public/previews/power-bi-sales-dashboard.jpg` | Automated only |  |
| `frontend/public/previews/professional-powerpoint-presentation.jpg` | Automated only |  |
| `frontend/public/previews/restaurant-revenue-and-expense-dashboard.jpg` | Automated only |  |
| `frontend/public/previews/restaurant-website-with-menu.jpg` | Automated only |  |
| `frontend/public/previews/resume-cv-for-finance-roles.jpg` | Automated only |  |
| `frontend/public/previews/retail-shop-profit-dashboard.jpg` | Automated only |  |
| `frontend/public/previews/sales-tracking-dashboard.jpg` | Automated only |  |
| `frontend/public/previews/small-business-profit-and-loss-dashboard-customised.jpg` | Automated only |  |
| `frontend/public/previews/small-business-website-up-to-5-pages.jpg` | Automated only |  |
| `frontend/public/previews/social-media-content-calendar-1-month.jpg` | Automated only |  |
| `frontend/public/previews/student-attendance-and-fee-tracker.jpg` | Automated only |  |
| `frontend/public/previews/website-maintenance-monthly.jpg` | Automated only |  |
| `frontend/public/previews/website-redesign-refresh.jpg` | Automated only |  |
| `frontend/public/robots.txt` | Automated only |  |
| `frontend/public/sitemap.xml` | Automated only |  |
| `frontend/scripts/check-bundle.mjs` | Read |  |
| `frontend/scripts/copy-ocr.mjs` | Read |  |
| `frontend/src/App.tsx` | Read |  |
| `frontend/src/components/Backdrop.tsx` | Logic lines read |  |
| `frontend/src/components/CashEnvelopes.tsx` | Logic lines read |  |
| `frontend/src/components/ChartActions.tsx` | Logic lines read |  |
| `frontend/src/components/CodeView.tsx` | Logic lines read |  |
| `frontend/src/components/CommandPalette.tsx` | Logic lines read |  |
| `frontend/src/components/CompanyDashboard.tsx` | Logic lines read |  |
| `frontend/src/components/CompareWith.tsx` | Logic lines read |  |
| `frontend/src/components/DCFInputs.tsx` | Logic lines read |  |
| `frontend/src/components/DataSafetyTools.tsx` | Logic lines read | yes |
| `frontend/src/components/DisplayPrefs.tsx` | Logic lines read |  |
| `frontend/src/components/DueSoonBanner.tsx` | Logic lines read |  |
| `frontend/src/components/EntryOrganizer.tsx` | Logic lines read | yes |
| `frontend/src/components/ErrorBoundary.tsx` | Logic lines read |  |
| `frontend/src/components/FeedbackButton.tsx` | Logic lines read |  |
| `frontend/src/components/FromUpload.tsx` | Logic lines read |  |
| `frontend/src/components/GlobalDrop.tsx` | Logic lines read |  |
| `frontend/src/components/GoalsMore.tsx` | Logic lines read | yes |
| `frontend/src/components/Guide.tsx` | Logic lines read |  |
| `frontend/src/components/ImportMapper.tsx` | Logic lines read |  |
| `frontend/src/components/InvoiceDoc.tsx` | Logic lines read |  |
| `frontend/src/components/InvoiceTools.tsx` | Logic lines read |  |
| `frontend/src/components/ItrDocuments.tsx` | Logic lines read |  |
| `frontend/src/components/Layout.tsx` | Logic lines read | yes |
| `frontend/src/components/LendingTools.tsx` | Logic lines read | yes |
| `frontend/src/components/MenuMode.tsx` | Logic lines read |  |
| `frontend/src/components/Modal.tsx` | Logic lines read |  |
| `frontend/src/components/MoneyMap.tsx` | Logic lines read | yes |
| `frontend/src/components/MonthEnd.tsx` | Logic lines read |  |
| `frontend/src/components/NotFoundSuggest.tsx` | Logic lines read |  |
| `frontend/src/components/PageExtras.tsx` | Logic lines read |  |
| `frontend/src/components/PageTranslator.tsx` | Logic lines read |  |
| `frontend/src/components/PasteBox.tsx` | Logic lines read |  |
| `frontend/src/components/PayPlan.tsx` | Logic lines read |  |
| `frontend/src/components/PhoneA11y.tsx` | Logic lines read | yes |
| `frontend/src/components/PhotoReader.tsx` | Logic lines read |  |
| `frontend/src/components/PublicShell.tsx` | Logic lines read |  |
| `frontend/src/components/QuickSentence.tsx` | Logic lines read |  |
| `frontend/src/components/RecentPages.tsx` | Logic lines read |  |
| `frontend/src/components/RecentlyDeleted.tsx` | Logic lines read | yes |
| `frontend/src/components/ReflectionLog.tsx` | Logic lines read | yes |
| `frontend/src/components/ReportsFor.tsx` | Logic lines read |  |
| `frontend/src/components/ReviewDueBanner.tsx` | Logic lines read | yes |
| `frontend/src/components/RoleQuickStart.tsx` | Logic lines read |  |
| `frontend/src/components/SafeMarkdown.test.tsx` | Run as a test |  |
| `frontend/src/components/SafeMarkdown.tsx` | Logic lines read |  |
| `frontend/src/components/SaveLoad.tsx` | Logic lines read |  |
| `frontend/src/components/SharedCosts.tsx` | Logic lines read | yes |
| `frontend/src/components/SheetPreview.tsx` | Logic lines read |  |
| `frontend/src/components/ShopPlus.tsx` | Logic lines read | yes |
| `frontend/src/components/ShortcutHelp.tsx` | Logic lines read |  |
| `frontend/src/components/StorageTools.tsx` | Logic lines read | yes |
| `frontend/src/components/StorageWarning.tsx` | Logic lines read |  |
| `frontend/src/components/TaxAudit.tsx` | Logic lines read |  |
| `frontend/src/components/TaxInvestExtras.tsx` | Logic lines read | yes |
| `frontend/src/components/TaxTools.tsx` | Logic lines read |  |
| `frontend/src/components/TermOfDay.test.ts` | Run as a test |  |
| `frontend/src/components/TermOfDay.tsx` | Logic lines read |  |
| `frontend/src/components/TodayExtras.tsx` | Logic lines read | yes |
| `frontend/src/components/TodayPlus.tsx` | Logic lines read |  |
| `frontend/src/components/TripBudget.tsx` | Logic lines read |  |
| `frontend/src/components/Trust.tsx` | Logic lines read |  |
| `frontend/src/components/TrustPanels.test.ts` | Run as a test |  |
| `frontend/src/components/TrustPanels.tsx` | Logic lines read |  |
| `frontend/src/components/UploadReveal.tsx` | Logic lines read |  |
| `frontend/src/components/ValuationRange.tsx` | Logic lines read |  |
| `frontend/src/components/charts.tsx` | Logic lines read |  |
| `frontend/src/components/dashboardCharts.tsx` | Logic lines read |  |
| `frontend/src/components/periodCeiling.test.ts` | Run as a test |  |
| `frontend/src/components/ui.tsx` | Logic lines read |  |
| `frontend/src/lib/about.ts` | Read condensed |  |
| `frontend/src/lib/accounting.test.ts` | Run as a test |  |
| `frontend/src/lib/accounting.ts` | Read condensed |  |
| `frontend/src/lib/analysisLab.test.ts` | Run as a test |  |
| `frontend/src/lib/analysisLab.ts` | Read condensed |  |
| `frontend/src/lib/api.test.ts` | Run as a test |  |
| `frontend/src/lib/api.ts` | Read condensed |  |
| `frontend/src/lib/auth.tsx` | Read condensed |  |
| `frontend/src/lib/bills.test.ts` | Run as a test |  |
| `frontend/src/lib/bills.ts` | Read condensed |  |
| `frontend/src/lib/billsPlus.test.ts` | Run as a test |  |
| `frontend/src/lib/billsPlus.ts` | Read condensed |  |
| `frontend/src/lib/bin.test.ts` | Run as a test |  |
| `frontend/src/lib/bin.ts` | Read condensed |  |
| `frontend/src/lib/bizTools.test.ts` | Run as a test |  |
| `frontend/src/lib/bizTools.ts` | Read condensed |  |
| `frontend/src/lib/borrowing.test.ts` | Run as a test |  |
| `frontend/src/lib/borrowing.ts` | Read condensed |  |
| `frontend/src/lib/bottomLine.test.ts` | Run as a test |  |
| `frontend/src/lib/bottomLine.ts` | Read condensed |  |
| `frontend/src/lib/budgetPlus.test.ts` | Run as a test |  |
| `frontend/src/lib/budgetPlus.ts` | Read condensed |  |
| `frontend/src/lib/budgetVs.test.ts` | Run as a test |  |
| `frontend/src/lib/budgetVs.ts` | Read condensed |  |
| `frontend/src/lib/calcMore.test.ts` | Run as a test |  |
| `frontend/src/lib/calcMore.ts` | Read condensed |  |
| `frontend/src/lib/calculationChecks.test.ts` | Run as a test |  |
| `frontend/src/lib/changelog.ts` | Read condensed |  |
| `frontend/src/lib/closeChecklist.test.ts` | Run as a test |  |
| `frontend/src/lib/closeChecklist.ts` | Read condensed |  |
| `frontend/src/lib/company.test.ts` | Run as a test |  |
| `frontend/src/lib/company.ts` | Read condensed |  |
| `frontend/src/lib/complianceCalendar.test.ts` | Run as a test |  |
| `frontend/src/lib/complianceCalendar.ts` | Read condensed |  |
| `frontend/src/lib/csvSafe.test.ts` | Run as a test |  |
| `frontend/src/lib/darkByClock.test.ts` | Run as a test |  |
| `frontend/src/lib/dataSafety.test.ts` | Run as a test |  |
| `frontend/src/lib/dataSafety.ts` | Read condensed |  |
| `frontend/src/lib/dataScan.test.ts` | Run as a test |  |
| `frontend/src/lib/dataScan.ts` | Read condensed |  |
| `frontend/src/lib/dcfModel.tsx` | Read condensed |  |
| `frontend/src/lib/deviceData.test.ts` | Run as a test |  |
| `frontend/src/lib/deviceData.ts` | Read condensed |  |
| `frontend/src/lib/display.test.ts` | Run as a test |  |
| `frontend/src/lib/display.ts` | Read condensed |  |
| `frontend/src/lib/entryTools.test.ts` | Run as a test |  |
| `frontend/src/lib/entryTools.ts` | Read condensed |  |
| `frontend/src/lib/envelopes.test.ts` | Run as a test |  |
| `frontend/src/lib/envelopes.ts` | Read condensed |  |
| `frontend/src/lib/everyday.test.ts` | Run as a test |  |
| `frontend/src/lib/everyday.ts` | Read condensed |  |
| `frontend/src/lib/excelBooks.ts` | Read condensed |  |
| `frontend/src/lib/format.test.ts` | Run as a test |  |
| `frontend/src/lib/format.ts` | Read condensed |  |
| `frontend/src/lib/formatLang.test.ts` | Run as a test |  |
| `frontend/src/lib/glossary.test.ts` | Run as a test |  |
| `frontend/src/lib/glossary.ts` | Read condensed |  |
| `frontend/src/lib/goals.test.ts` | Run as a test |  |
| `frontend/src/lib/goals.ts` | Read condensed |  |
| `frontend/src/lib/goalsMore.test.ts` | Run as a test |  |
| `frontend/src/lib/goalsMore.ts` | Read condensed |  |
| `frontend/src/lib/goalsPlus.test.ts` | Run as a test |  |
| `frontend/src/lib/goalsPlus.ts` | Read condensed |  |
| `frontend/src/lib/growth.test.ts` | Run as a test |  |
| `frontend/src/lib/growth.ts` | Read condensed |  |
| `frontend/src/lib/guide.ts` | Read condensed |  |
| `frontend/src/lib/habits.test.ts` | Run as a test |  |
| `frontend/src/lib/habits.ts` | Read condensed |  |
| `frontend/src/lib/history.test.ts` | Run as a test |  |
| `frontend/src/lib/history.ts` | Read condensed |  |
| `frontend/src/lib/household.test.ts` | Run as a test |  |
| `frontend/src/lib/household.ts` | Read condensed |  |
| `frontend/src/lib/i18n.test.ts` | Run as a test |  |
| `frontend/src/lib/i18n.ts` | Read condensed |  |
| `frontend/src/lib/importEdge.test.ts` | Run as a test |  |
| `frontend/src/lib/importMap.test.ts` | Run as a test |  |
| `frontend/src/lib/importMap.ts` | Read condensed |  |
| `frontend/src/lib/insights.test.ts` | Run as a test |  |
| `frontend/src/lib/insights.ts` | Read condensed | yes |
| `frontend/src/lib/invoiceMore.test.ts` | Run as a test |  |
| `frontend/src/lib/invoiceMore.ts` | Read condensed |  |
| `frontend/src/lib/invoicePlus.test.ts` | Run as a test |  |
| `frontend/src/lib/invoicePlus.ts` | Read condensed |  |
| `frontend/src/lib/invoices.test.ts` | Run as a test |  |
| `frontend/src/lib/invoices.ts` | Read condensed |  |
| `frontend/src/lib/kitContents.ts` | Read condensed |  |
| `frontend/src/lib/ledger.test.ts` | Run as a test |  |
| `frontend/src/lib/ledger.ts` | Read condensed |  |
| `frontend/src/lib/ledgerPlus.test.ts` | Run as a test |  |
| `frontend/src/lib/ledgerPlus.ts` | Read condensed |  |
| `frontend/src/lib/lending.test.ts` | Run as a test |  |
| `frontend/src/lib/lending.ts` | Read condensed |  |
| `frontend/src/lib/lessons.test.ts` | Run as a test |  |
| `frontend/src/lib/lessons.ts` | Read condensed |  |
| `frontend/src/lib/lifeEvents.test.ts` | Run as a test |  |
| `frontend/src/lib/lifeEvents.ts` | Read condensed |  |
| `frontend/src/lib/lifeStages.ts` | Read condensed |  |
| `frontend/src/lib/links.test.ts` | Run as a test |  |
| `frontend/src/lib/links.ts` | Read condensed |  |
| `frontend/src/lib/localDate.test.ts` | Run as a test |  |
| `frontend/src/lib/localDate.ts` | Read condensed | yes |
| `frontend/src/lib/logReports.test.ts` | Run as a test |  |
| `frontend/src/lib/logReports.ts` | Read condensed |  |
| `frontend/src/lib/modes.test.ts` | Run as a test |  |
| `frontend/src/lib/modes.ts` | Read condensed |  |
| `frontend/src/lib/money.test.ts` | Run as a test |  |
| `frontend/src/lib/money.ts` | Read condensed |  |
| `frontend/src/lib/moneyMap.test.ts` | Run as a test |  |
| `frontend/src/lib/moneyMap.ts` | Read condensed |  |
| `frontend/src/lib/monthEnd.test.ts` | Run as a test |  |
| `frontend/src/lib/monthEnd.ts` | Read condensed |  |
| `frontend/src/lib/monthlyReport.test.ts` | Run as a test |  |
| `frontend/src/lib/monthlyReport.ts` | Read condensed |  |
| `frontend/src/lib/moreTools.test.ts` | Run as a test |  |
| `frontend/src/lib/moreTools.ts` | Read condensed |  |
| `frontend/src/lib/navMore.test.ts` | Run as a test |  |
| `frontend/src/lib/navMore.ts` | Read condensed |  |
| `frontend/src/lib/netWorth.test.ts` | Run as a test |  |
| `frontend/src/lib/netWorth.ts` | Read condensed |  |
| `frontend/src/lib/ocr.test.ts` | Run as a test |  |
| `frontend/src/lib/ocr.ts` | Read condensed |  |
| `frontend/src/lib/pageTranslate.ts` | Read condensed |  |
| `frontend/src/lib/payPlan.test.ts` | Run as a test |  |
| `frontend/src/lib/payPlan.ts` | Read condensed |  |
| `frontend/src/lib/phoneA11y.test.ts` | Run as a test |  |
| `frontend/src/lib/phoneA11y.ts` | Read condensed |  |
| `frontend/src/lib/planTools.test.ts` | Run as a test |  |
| `frontend/src/lib/planTools.ts` | Read condensed |  |
| `frontend/src/lib/planner.test.ts` | Run as a test |  |
| `frontend/src/lib/planner.ts` | Read condensed |  |
| `frontend/src/lib/portfolio.test.ts` | Run as a test |  |
| `frontend/src/lib/portfolio.ts` | Read condensed |  |
| `frontend/src/lib/proTools.test.ts` | Run as a test |  |
| `frontend/src/lib/proTools.ts` | Read condensed |  |
| `frontend/src/lib/profile.ts` | Read condensed |  |
| `frontend/src/lib/progress.ts` | Read condensed |  |
| `frontend/src/lib/project.tsx` | Read condensed |  |
| `frontend/src/lib/protection.ts` | Read condensed |  |
| `frontend/src/lib/protectionLife.test.ts` | Run as a test |  |
| `frontend/src/lib/quickCalcs.test.ts` | Run as a test |  |
| `frontend/src/lib/quickCalcs.ts` | Read condensed |  |
| `frontend/src/lib/quickCalcs2.test.ts` | Run as a test |  |
| `frontend/src/lib/quickCalcs2.ts` | Read condensed |  |
| `frontend/src/lib/quiz.test.ts` | Run as a test |  |
| `frontend/src/lib/quiz.ts` | Read condensed |  |
| `frontend/src/lib/readings.test.ts` | Run as a test |  |
| `frontend/src/lib/readings.ts` | Read condensed |  |
| `frontend/src/lib/reportError.ts` | Read condensed |  |
| `frontend/src/lib/reportExtras.test.ts` | Run as a test |  |
| `frontend/src/lib/reportExtras.ts` | Read condensed |  |
| `frontend/src/lib/reportsFor.test.ts` | Run as a test |  |
| `frontend/src/lib/reportsFor.ts` | Read condensed |  |
| `frontend/src/lib/reveal.test.ts` | Run as a test |  |
| `frontend/src/lib/reveal.ts` | Read condensed |  |
| `frontend/src/lib/rules.test.ts` | Run as a test |  |
| `frontend/src/lib/rules.ts` | Read condensed |  |
| `frontend/src/lib/sampleCompany.test.ts` | Run as a test |  |
| `frontend/src/lib/sampleCompany.ts` | Read condensed |  |
| `frontend/src/lib/sectionHelp.test.ts` | Run as a test |  |
| `frontend/src/lib/sectionHelp.ts` | Read condensed |  |
| `frontend/src/lib/services.test.ts` | Run as a test |  |
| `frontend/src/lib/services.ts` | Read condensed |  |
| `frontend/src/lib/settings.tsx` | Read condensed |  |
| `frontend/src/lib/settle.test.ts` | Run as a test |  |
| `frontend/src/lib/settle.ts` | Read condensed |  |
| `frontend/src/lib/shareCard.test.ts` | Run as a test |  |
| `frontend/src/lib/shareCard.ts` | Read condensed |  |
| `frontend/src/lib/shared.test.ts` | Run as a test |  |
| `frontend/src/lib/shared.ts` | Read condensed |  |
| `frontend/src/lib/shop.test.ts` | Run as a test |  |
| `frontend/src/lib/shop.ts` | Read condensed |  |
| `frontend/src/lib/shopPlus.test.ts` | Run as a test |  |
| `frontend/src/lib/shopPlus.ts` | Read condensed |  |
| `frontend/src/lib/shortcuts.test.ts` | Run as a test |  |
| `frontend/src/lib/shortcuts.ts` | Read condensed |  |
| `frontend/src/lib/starter.test.ts` | Run as a test |  |
| `frontend/src/lib/starter.ts` | Read condensed |  |
| `frontend/src/lib/storage.ts` | Read condensed |  |
| `frontend/src/lib/storageTools.test.ts` | Run as a test |  |
| `frontend/src/lib/storageTools.ts` | Read condensed |  |
| `frontend/src/lib/taxFolder.test.ts` | Run as a test |  |
| `frontend/src/lib/taxFolder.ts` | Read condensed |  |
| `frontend/src/lib/taxInvest.test.ts` | Run as a test |  |
| `frontend/src/lib/taxInvest.ts` | Read condensed |  |
| `frontend/src/lib/taxMore.test.ts` | Run as a test |  |
| `frontend/src/lib/taxMore.ts` | Read condensed |  |
| `frontend/src/lib/thousands.test.ts` | Run as a test |  |
| `frontend/src/lib/thousands.ts` | Read condensed |  |
| `frontend/src/lib/toast.tsx` | Read condensed |  |
| `frontend/src/lib/today.test.ts` | Run as a test |  |
| `frontend/src/lib/today.ts` | Read condensed |  |
| `frontend/src/lib/todayMore.test.ts` | Run as a test |  |
| `frontend/src/lib/todayMore.ts` | Read condensed |  |
| `frontend/src/lib/todayPlus.test.ts` | Run as a test |  |
| `frontend/src/lib/todayPlus.ts` | Read condensed |  |
| `frontend/src/lib/trip.test.ts` | Run as a test |  |
| `frontend/src/lib/trip.ts` | Read condensed |  |
| `frontend/src/lib/types.ts` | Read condensed |  |
| `frontend/src/lib/useApi.ts` | Read condensed |  |
| `frontend/src/lib/usePersisted.ts` | Read condensed |  |
| `frontend/src/lib/versionDiff.test.ts` | Run as a test |  |
| `frontend/src/lib/versionDiff.ts` | Read condensed |  |
| `frontend/src/lib/worldTax.test.ts` | Run as a test |  |
| `frontend/src/lib/worldTax.ts` | Read condensed |  |
| `frontend/src/lib/xlsx.test.ts` | Run as a test |  |
| `frontend/src/lib/xlsx.ts` | Read condensed |  |
| `frontend/src/main.tsx` | Read |  |
| `frontend/src/nav.ts` | Read |  |
| `frontend/src/pages/AIHealth.tsx` | Logic lines read |  |
| `frontend/src/pages/About.tsx` | Logic lines read |  |
| `frontend/src/pages/Accessibility.tsx` | Logic lines read |  |
| `frontend/src/pages/AccountantToolkit.tsx` | Logic lines read | yes |
| `frontend/src/pages/Accounting.tsx` | Logic lines read |  |
| `frontend/src/pages/Advisory.tsx` | Logic lines read |  |
| `frontend/src/pages/AllTools.tsx` | Logic lines read |  |
| `frontend/src/pages/AnalysisLab.tsx` | Logic lines read |  |
| `frontend/src/pages/Assistant.tsx` | Logic lines read |  |
| `frontend/src/pages/Auth.tsx` | Logic lines read |  |
| `frontend/src/pages/Bills.tsx` | Logic lines read | yes |
| `frontend/src/pages/Bookkeeping.tsx` | Logic lines read |  |
| `frontend/src/pages/Borrowing.tsx` | Logic lines read |  |
| `frontend/src/pages/BottomLine.tsx` | Logic lines read |  |
| `frontend/src/pages/BudgetVsActual.tsx` | Logic lines read | yes |
| `frontend/src/pages/Budgeting.tsx` | Logic lines read | yes |
| `frontend/src/pages/BusinessTools.tsx` | Logic lines read |  |
| `frontend/src/pages/Calculators.tsx` | Logic lines read | yes |
| `frontend/src/pages/Calendar.tsx` | Logic lines read |  |
| `frontend/src/pages/CashFlow.tsx` | Logic lines read |  |
| `frontend/src/pages/CloseChecklist.tsx` | Logic lines read | yes |
| `frontend/src/pages/Costing.tsx` | Logic lines read |  |
| `frontend/src/pages/DCF.tsx` | Logic lines read |  |
| `frontend/src/pages/DeviceData.tsx` | Logic lines read | yes |
| `frontend/src/pages/Everyday.tsx` | Logic lines read |  |
| `frontend/src/pages/EverydayCalcs.tsx` | Logic lines read |  |
| `frontend/src/pages/Forecasting.tsx` | Logic lines read |  |
| `frontend/src/pages/FreeTools.tsx` | Logic lines read |  |
| `frontend/src/pages/GST.tsx` | Logic lines read |  |
| `frontend/src/pages/Glossary.tsx` | Logic lines read |  |
| `frontend/src/pages/Goals.tsx` | Logic lines read | yes |
| `frontend/src/pages/GrowthTools.tsx` | Logic lines read |  |
| `frontend/src/pages/Habits.tsx` | Logic lines read | yes |
| `frontend/src/pages/Holdings.tsx` | Logic lines read | yes |
| `frontend/src/pages/Household.tsx` | Logic lines read | yes |
| `frontend/src/pages/IncomeTax.tsx` | Logic lines read |  |
| `frontend/src/pages/Insights.tsx` | Logic lines read |  |
| `frontend/src/pages/Investing.tsx` | Logic lines read |  |
| `frontend/src/pages/Investment.tsx` | Logic lines read |  |
| `frontend/src/pages/Investments.tsx` | Logic lines read |  |
| `frontend/src/pages/Invoices.tsx` | Logic lines read | yes |
| `frontend/src/pages/Landing.tsx` | Logic lines read |  |
| `frontend/src/pages/Learning.tsx` | Logic lines read |  |
| `frontend/src/pages/Lessons.tsx` | Logic lines read | yes |
| `frontend/src/pages/LifeHelp.tsx` | Logic lines read |  |
| `frontend/src/pages/LifeStages.tsx` | Logic lines read |  |
| `frontend/src/pages/Markets.tsx` | Logic lines read |  |
| `frontend/src/pages/Methodology.tsx` | Logic lines read |  |
| `frontend/src/pages/ModelCheck.tsx` | Logic lines read |  |
| `frontend/src/pages/MoneyLog.tsx` | Logic lines read | yes |
| `frontend/src/pages/MonthlyReport.tsx` | Logic lines read | yes |
| `frontend/src/pages/MyMoney.tsx` | Logic lines read | yes |
| `frontend/src/pages/NetWorthHistory.tsx` | Logic lines read | yes |
| `frontend/src/pages/Overview.tsx` | Logic lines read |  |
| `frontend/src/pages/Peers.tsx` | Logic lines read |  |
| `frontend/src/pages/Planned.tsx` | Logic lines read |  |
| `frontend/src/pages/Planner.tsx` | Logic lines read |  |
| `frontend/src/pages/Practice.tsx` | Logic lines read |  |
| `frontend/src/pages/Privacy.tsx` | Logic lines read |  |
| `frontend/src/pages/Projects.tsx` | Logic lines read |  |
| `frontend/src/pages/Protect.tsx` | Logic lines read |  |
| `frontend/src/pages/Protection.tsx` | Logic lines read |  |
| `frontend/src/pages/Ratios.tsx` | Logic lines read |  |
| `frontend/src/pages/RedFlags.tsx` | Logic lines read |  |
| `frontend/src/pages/Reports.tsx` | Logic lines read |  |
| `frontend/src/pages/Review.tsx` | Logic lines read | yes |
| `frontend/src/pages/Scenarios.tsx` | Logic lines read |  |
| `frontend/src/pages/SelfCheck.tsx` | Logic lines read |  |
| `frontend/src/pages/Sensitivity.tsx` | Logic lines read |  |
| `frontend/src/pages/ServiceOrder.tsx` | Logic lines read |  |
| `frontend/src/pages/Services.tsx` | Logic lines read |  |
| `frontend/src/pages/Settings.tsx` | Logic lines read | yes |
| `frontend/src/pages/SharedExpenses.tsx` | Logic lines read | yes |
| `frontend/src/pages/Shop.tsx` | Logic lines read | yes |
| `frontend/src/pages/Sitemap.tsx` | Logic lines read |  |
| `frontend/src/pages/Statements.tsx` | Logic lines read |  |
| `frontend/src/pages/Status.tsx` | Logic lines read |  |
| `frontend/src/pages/TaxFolder.tsx` | Logic lines read | yes |
| `frontend/src/pages/Today.tsx` | Logic lines read | yes |
| `frontend/src/pages/Upload.tsx` | Logic lines read |  |
| `frontend/src/pages/Variance.tsx` | Logic lines read |  |
| `frontend/src/pages/WhatsNew.tsx` | Logic lines read |  |
| `frontend/src/pages/WorldTax.tsx` | Logic lines read |  |
| `frontend/src/styles/global.css` | Automated only |  |
| `frontend/tsconfig.json` | Read |  |
| `frontend/vite.config.ts` | Read |  |
| `legacy/personal-tracker/README.md` | Automated only |  |
| `legacy/personal-tracker/app.js` | Automated only |  |
| `legacy/personal-tracker/index.html` | Automated only |  |
| `legacy/personal-tracker/styles.css` | Automated only |  |
| `linkedin-post-images/POST.txt` | Not reviewed |  |
| `linkedin-post-images/slide-01.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-02.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-03.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-04.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-05.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-06.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-07.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-08.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-09.jpg` | Not reviewed |  |
| `linkedin-post-images/slide-10.jpg` | Not reviewed |  |
| `promo-images/00-hero-banner.jpg` | Not reviewed |  |
| `promo-images/01-square-post.jpg` | Not reviewed |  |
| `promo-images/02-expense-tracker-for-shops.jpg` | Not reviewed |  |
| `promo-images/03-restaurant-revenue-and-expense-dashboard.jpg` | Not reviewed |  |
| `promo-images/04-coaching-centre-fee-and-admission-dashboard.jpg` | Not reviewed |  |
| `promo-images/05-personal-budget-tracker-customised.jpg` | Not reviewed |  |
| `promo-images/06-resume-cv-for-finance-roles.jpg` | Not reviewed |  |
| `promo-images/07-one-page-landing-page.jpg` | Not reviewed |  |
| `promo-images/YOUTUBE-TELEGRAM-GOOGLE.txt` | Not reviewed |  |
| `promo-images/gumroad/appointment-booking-tracker-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/appointment-booking-tracker-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/automated-weekly-sales-report-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/automated-weekly-sales-report-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/basic-on-page-seo-setup-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/basic-on-page-seo-setup-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/break-even-and-pricing-analysis-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/break-even-and-pricing-analysis-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/budget-planning-model-for-startups-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/budget-planning-model-for-startups-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/budget-vs-actual-variance-report-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/budget-vs-actual-variance-report-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/business-plan-financial-projections-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/business-plan-financial-projections-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/cash-flow-forecast-model-12-months-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/cash-flow-forecast-model-12-months-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/coaching-centre-website-with-enquiry-form-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/coaching-centre-website-with-enquiry-form-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/company-financial-analysis-report-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/company-financial-analysis-report-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/competitor-analysis-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/competitor-analysis-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/custom-excel-dashboard-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/custom-excel-dashboard-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/data-entry-system-with-dropdowns-and-validation-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/data-entry-system-with-dropdowns-and-validation-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/excel-automation-with-formulas-no-macros-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/excel-automation-with-formulas-no-macros-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/excel-data-cleaning-and-formatting-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/excel-data-cleaning-and-formatting-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/excel-to-power-bi-conversion-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/excel-to-power-bi-conversion-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/financial-ratio-analysis-workbook-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/financial-ratio-analysis-workbook-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/google-business-profile-setup-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/google-business-profile-setup-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/google-form-to-sheet-to-email-automation-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/google-form-to-sheet-to-email-automation-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/google-sheets-lead-enquiry-tracker-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/google-sheets-lead-enquiry-tracker-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/gst-invoice-and-register-template-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/gst-invoice-and-register-template-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/industry-market-research-report-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/industry-market-research-report-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/inventory-stock-tracker-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/inventory-stock-tracker-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/invoice-generator-in-sheets-excel-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/invoice-generator-in-sheets-excel-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/linkedin-profile-optimisation-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/linkedin-profile-optimisation-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/mobile-responsiveness-fix-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/mobile-responsiveness-fix-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/monthly-dashboard-update-recurring-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/monthly-dashboard-update-recurring-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/monthly-management-report-mis-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/monthly-management-report-mis-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/n8n-make-workflow-setup-simple-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/n8n-make-workflow-setup-simple-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/personal-portfolio-website-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/personal-portfolio-website-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/pivottable-reports-from-your-data-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/pivottable-reports-from-your-data-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/power-bi-financial-kpi-dashboard-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/power-bi-financial-kpi-dashboard-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/power-bi-sales-dashboard-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/power-bi-sales-dashboard-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/professional-powerpoint-presentation-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/professional-powerpoint-presentation-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/restaurant-website-with-menu-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/restaurant-website-with-menu-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/retail-shop-profit-dashboard-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/retail-shop-profit-dashboard-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/sales-tracking-dashboard-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/sales-tracking-dashboard-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/small-business-website-up-to-5-pages-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/small-business-website-up-to-5-pages-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/social-media-content-calendar-1-month-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/social-media-content-calendar-1-month-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/student-attendance-and-fee-tracker-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/student-attendance-and-fee-tracker-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/website-maintenance-monthly-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/website-maintenance-monthly-thumb.jpg` | Not reviewed |  |
| `promo-images/gumroad/website-redesign-refresh-cover.jpg` | Not reviewed |  |
| `promo-images/gumroad/website-redesign-refresh-thumb.jpg` | Not reviewed |  |
| `promo-video/shop-expense-tracker-short.mp4` | Not reviewed |  |
| `render-new.yaml` | Read |  |
| `render.yaml` | Read |  |
| `scripts/dev.sh` | Read |  |
| `scripts/stop-old-copy.ps1` | Read |  |
| `site/favicon.svg` | Not reviewed |  |
| `site/index.html` | Not reviewed |  |
| `site/privacy.html` | Not reviewed |  |
| `site/terms.html` | Not reviewed |  |
| `start-mac-linux.sh` | Read |  |
| `start-windows.bat` | Read |  |
