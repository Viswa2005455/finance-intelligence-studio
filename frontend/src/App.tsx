import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { DCFModelProvider } from './lib/dcfModel';
import { SettingsProvider } from './lib/settings';
import { ToastProvider } from './lib/toast';
import { CodeLab } from './pages/Planned';
import { AuthProvider, useAuth } from './lib/auth';
import { ProjectProvider } from './lib/project';
import { Activity } from 'lucide-react';

// The menu and top bar are needed only after signing in, so visitors do not download them.
const Layout = lazy(() => import('./components/Layout').then((m) => ({ default: m.Layout })));
const AuthScreen = lazy(() => import('./pages/Auth').then((m) => ({ default: m.AuthScreen })));
const Landing = lazy(() => import('./pages/Landing').then((m) => ({ default: m.Landing })));
const Methodology = lazy(() => import('./pages/Methodology').then((m) => ({ default: m.Methodology })));
const WhatsNew = lazy(() => import('./pages/WhatsNew').then((m) => ({ default: m.WhatsNew })));
const AllTools = lazy(() => import('./pages/AllTools').then((m) => ({ default: m.AllTools })));
const NotFoundSuggest = lazy(() => import('./components/NotFoundSuggest').then((m) => ({ default: m.NotFoundSuggest })));
const Overview = lazy(() => import('./pages/Overview').then((m) => ({ default: m.Overview })));
const UploadPage = lazy(() => import('./pages/Upload').then((m) => ({ default: m.UploadPage })));
const Forecasting = lazy(() => import('./pages/Forecasting').then((m) => ({ default: m.Forecasting })));
const Variance = lazy(() => import('./pages/Variance').then((m) => ({ default: m.Variance })));
const Ratios = lazy(() => import('./pages/Ratios').then((m) => ({ default: m.Ratios })));
const DCF = lazy(() => import('./pages/DCF').then((m) => ({ default: m.DCF })));
const Investment = lazy(() => import('./pages/Investment').then((m) => ({ default: m.Investment })));
const Scenarios = lazy(() => import('./pages/Scenarios').then((m) => ({ default: m.Scenarios })));
const Sensitivity = lazy(() => import('./pages/Sensitivity').then((m) => ({ default: m.Sensitivity })));
const Learning = lazy(() => import('./pages/Learning').then((m) => ({ default: m.Learning })));
const Budgeting = lazy(() => import('./pages/Budgeting').then((m) => ({ default: m.Budgeting })));
const Statements = lazy(() => import('./pages/Statements').then((m) => ({ default: m.Statements })));
const CashFlow = lazy(() => import('./pages/CashFlow').then((m) => ({ default: m.CashFlow })));
const Projects = lazy(() => import('./pages/Projects').then((m) => ({ default: m.Projects })));
const RedFlags = lazy(() => import('./pages/RedFlags').then((m) => ({ default: m.RedFlags })));
const ModelCheck = lazy(() => import('./pages/ModelCheck').then((m) => ({ default: m.ModelCheck })));
const AIHealth = lazy(() => import('./pages/AIHealth').then((m) => ({ default: m.AIHealth })));
const Peers = lazy(() => import('./pages/Peers').then((m) => ({ default: m.Peers })));
const Assistant = lazy(() => import('./pages/Assistant').then((m) => ({ default: m.Assistant })));
const Costing = lazy(() => import('./pages/Costing').then((m) => ({ default: m.Costing })));
const Accounting = lazy(() => import('./pages/Accounting').then((m) => ({ default: m.Accounting })));
const Investments = lazy(() => import('./pages/Investments').then((m) => ({ default: m.Investments })));
const IncomeTax = lazy(() => import('./pages/IncomeTax').then((m) => ({ default: m.IncomeTax })));
const GST = lazy(() => import('./pages/GST').then((m) => ({ default: m.GST })));
const Markets = lazy(() => import('./pages/Markets').then((m) => ({ default: m.Markets })));
const Glossary = lazy(() => import('./pages/Glossary').then((m) => ({ default: m.Glossary })));
const SelfCheck = lazy(() => import('./pages/SelfCheck').then((m) => ({ default: m.SelfCheck })));
const Investing = lazy(() => import('./pages/Investing').then((m) => ({ default: m.Investing })));
const AccountantToolkit = lazy(() => import('./pages/AccountantToolkit').then((m) => ({ default: m.AccountantToolkit })));
const Accessibility = lazy(() => import('./pages/Accessibility').then((m) => ({ default: m.Accessibility })));
const Advisory = lazy(() => import('./pages/Advisory').then((m) => ({ default: m.Advisory })));
const Calculators = lazy(() => import('./pages/Calculators').then((m) => ({ default: m.Calculators })));
const MyMoney = lazy(() => import('./pages/MyMoney').then((m) => ({ default: m.MyMoney })));
const Protect = lazy(() => import('./pages/Protect').then((m) => ({ default: m.Protect })));
const Calendar = lazy(() => import('./pages/Calendar').then((m) => ({ default: m.Calendar })));
const CloseChecklist = lazy(() => import('./pages/CloseChecklist').then((m) => ({ default: m.CloseChecklist })));
const BottomLine = lazy(() => import('./pages/BottomLine').then((m) => ({ default: m.BottomLine })));
const Borrowing = lazy(() => import('./pages/Borrowing').then((m) => ({ default: m.Borrowing })));
const Everyday = lazy(() => import('./pages/Everyday').then((m) => ({ default: m.Everyday })));
const Protection = lazy(() => import('./pages/Protection').then((m) => ({ default: m.Protection })));
const LifeStages = lazy(() => import('./pages/LifeStages').then((m) => ({ default: m.LifeStages })));
const Bookkeeping = lazy(() => import('./pages/Bookkeeping').then((m) => ({ default: m.Bookkeeping })));
const AnalysisLab = lazy(() => import('./pages/AnalysisLab').then((m) => ({ default: m.AnalysisLab })));
const GrowthTools = lazy(() => import('./pages/GrowthTools').then((m) => ({ default: m.GrowthTools })));
const DeviceData = lazy(() => import('./pages/DeviceData').then((m) => ({ default: m.DeviceData })));
const Practice = lazy(() => import('./pages/Practice').then((m) => ({ default: m.Practice })));
const MoneyLog = lazy(() => import('./pages/MoneyLog').then((m) => ({ default: m.MoneyLog })));
const BudgetVsActual = lazy(() => import('./pages/BudgetVsActual').then((m) => ({ default: m.BudgetVsActual })));
const MonthlyReport = lazy(() => import('./pages/MonthlyReport').then((m) => ({ default: m.MonthlyReport })));
const Bills = lazy(() => import('./pages/Bills').then((m) => ({ default: m.Bills })));
const NetWorthHistory = lazy(() => import('./pages/NetWorthHistory').then((m) => ({ default: m.NetWorthHistory })));
const Invoices = lazy(() => import('./pages/Invoices').then((m) => ({ default: m.Invoices })));
const TaxFolder = lazy(() => import('./pages/TaxFolder').then((m) => ({ default: m.TaxFolder })));
const Goals = lazy(() => import('./pages/Goals').then((m) => ({ default: m.Goals })));
const SharedExpenses = lazy(() => import('./pages/SharedExpenses').then((m) => ({ default: m.SharedExpenses })));
const Holdings = lazy(() => import('./pages/Holdings').then((m) => ({ default: m.Holdings })));
const Household = lazy(() => import('./pages/Household').then((m) => ({ default: m.Household })));
const Review = lazy(() => import('./pages/Review').then((m) => ({ default: m.Review })));
const Sitemap = lazy(() => import('./pages/Sitemap').then((m) => ({ default: m.Sitemap })));
const Shop = lazy(() => import('./pages/Shop').then((m) => ({ default: m.Shop })));
const Habits = lazy(() => import('./pages/Habits').then((m) => ({ default: m.Habits })));
const EverydayCalcs = lazy(() => import('./pages/EverydayCalcs').then((m) => ({ default: m.EverydayCalcs })));
const LifeHelp = lazy(() => import('./pages/LifeHelp').then((m) => ({ default: m.LifeHelp })));
const Lessons = lazy(() => import('./pages/Lessons').then((m) => ({ default: m.Lessons })));
const About = lazy(() => import('./pages/About').then((m) => ({ default: m.About })));
const Today = lazy(() => import('./pages/Today').then((m) => ({ default: m.Today })));
const Insights = lazy(() => import('./pages/Insights').then((m) => ({ default: m.Insights })));
const BusinessTools = lazy(() => import('./pages/BusinessTools').then((m) => ({ default: m.BusinessTools })));
const Planner = lazy(() => import('./pages/Planner').then((m) => ({ default: m.Planner })));
const WorldTax = lazy(() => import('./pages/WorldTax').then((m) => ({ default: m.WorldTax })));
const Reports = lazy(() => import('./pages/Reports').then((m) => ({ default: m.Reports })));
const ServicesList = lazy(() => import('./pages/Services').then((m) => ({ default: m.ServicesList })));
const ServiceDetail = lazy(() => import('./pages/Services').then((m) => ({ default: m.ServiceDetail })));
const ServiceThankYou = lazy(() => import('./pages/Services').then((m) => ({ default: m.ServiceThankYou })));
const Privacy = lazy(() => import('./pages/Privacy').then((m) => ({ default: m.Privacy })));
const Status = lazy(() => import('./pages/Status').then((m) => ({ default: m.Status })));
const FreeTools = lazy(() => import('./pages/FreeTools').then((m) => ({ default: m.FreeTools })));
const SettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.SettingsPage })));

export function App() {
  // The methodology and what's-new pages are public too: anyone can read how the numbers are calculated.
  if (window.location.pathname === '/methodology') return <SettingsProvider><Suspense fallback={null}><Methodology /></Suspense></SettingsProvider>;
  if (window.location.pathname === '/whats-new') return <SettingsProvider><Suspense fallback={null}><WhatsNew /></Suspense></SettingsProvider>;
  if (window.location.pathname === '/privacy') return <SettingsProvider><Suspense fallback={null}><Privacy /></Suspense></SettingsProvider>;
  if (window.location.pathname === '/accessibility') return <SettingsProvider><Suspense fallback={null}><Accessibility /></Suspense></SettingsProvider>;
  // Everyday calculators are free to use without an account.
  if (window.location.pathname === '/free') return <SettingsProvider><ToastProvider><BrowserRouter><Suspense fallback={null}><FreeTools /></Suspense></BrowserRouter></ToastProvider></SettingsProvider>;
  if (window.location.pathname === '/status') return <SettingsProvider><Suspense fallback={null}><Status /></Suspense></SettingsProvider>;
  // The services catalogue is public: visitors see it without an account.
  if (window.location.pathname === '/services' || window.location.pathname.startsWith('/services/')) {
    return (
      <BrowserRouter>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/services" element={<ServicesList />} />
            <Route path="/services/thank-you" element={<ServiceThankYou />} />
            <Route path="/services/:slug" element={<ServiceDetail />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    );
  }
  return (
    <SettingsProvider>
      <ToastProvider>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </ToastProvider>
    </SettingsProvider>
  );
}

/** Signed-out visitors see the overview and a working demo first; sign-in and sign-up are one click away. */
function Entry() {
  const { expired } = useAuth();
  const resetLink = new URLSearchParams(window.location.search).has('reset');
  const [view, setView] = useState<'home' | 'login' | 'register' | 'reset'>(resetLink ? 'reset' : expired ? 'login' : 'home');
  return (
    <Suspense fallback={null}>
      {view === 'home' ? <Landing onSignIn={() => setView('login')} onRegister={() => setView('register')} /> : <AuthScreen key={view} initialMode={view} onBack={() => setView('home')} />}
    </Suspense>
  );
}

/** Everything except the sign-in screen requires an account. */
function Gate() {
  const { user, loading } = useAuth();
  const splash = <div className="splash"><div className="brand-mark" style={{ width: 44, height: 44 }}><Activity size={22} /></div></div>;
  if (loading) return splash;
  if (!user) return <Entry />;
  return (
    <ProjectProvider key={user.id}>
        <DCFModelProvider>
          <BrowserRouter>
            <Suspense fallback={splash}>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Overview />} />
                <Route path="projects" element={<Projects />} />
                <Route path="all" element={<AllTools />} />
                <Route path="my-money" element={<MyMoney />} />
                <Route path="protect" element={<Protect />} />
                <Route path="upload" element={<UploadPage />} />
                <Route path="budgeting" element={<Budgeting />} />
                <Route path="forecasting" element={<Forecasting />} />
                <Route path="variance" element={<Variance />} />
                <Route path="costing" element={<Costing />} />
                <Route path="close" element={<CloseChecklist />} />
                <Route path="calendar" element={<Calendar />} />
                <Route path="calculators" element={<Calculators />} />
                <Route path="advisory" element={<Advisory />} />
                <Route path="investing" element={<Investing />} />
                <Route path="accountant" element={<AccountantToolkit />} />
                <Route path="glossary" element={<Glossary />} />
                <Route path="self-check" element={<SelfCheck />} />
                <Route path="accounting" element={<Accounting />} />
                <Route path="investments" element={<Investments />} />
                <Route path="markets" element={<Markets />} />
                <Route path="income-tax" element={<IncomeTax />} />
                <Route path="gst" element={<GST />} />
                <Route path="statements" element={<Statements />} />
                <Route path="ratios" element={<Ratios />} />
                <Route path="cash-flow" element={<CashFlow />} />
                <Route path="red-flags" element={<RedFlags />} />
                <Route path="model-check" element={<ModelCheck />} />
                <Route path="peers" element={<Peers />} />
                <Route path="scenarios" element={<Scenarios />} />
                <Route path="sensitivity" element={<Sensitivity />} />
                <Route path="dcf" element={<DCF />} />
                <Route path="investment" element={<Investment />} />
                <Route path="code-lab" element={<CodeLab />} />
                <Route path="assistant" element={<Assistant />} />
                <Route path="ai-health" element={<AIHealth />} />
                <Route path="reports" element={<Reports />} />
                <Route path="bottom-line" element={<BottomLine />} />
                <Route path="world-tax" element={<WorldTax />} />
                <Route path="planner" element={<Planner />} />
                <Route path="business-tools" element={<BusinessTools />} />
                <Route path="insights" element={<Insights />} />
                <Route path="today" element={<Today />} />
                <Route path="holdings" element={<Holdings />} />
                <Route path="household" element={<Household />} />
                <Route path="review" element={<Review />} />
                <Route path="sitemap" element={<Sitemap />} />
                <Route path="shop" element={<Shop />} />
                <Route path="habits" element={<Habits />} />
                <Route path="about" element={<About />} />
                <Route path="lessons" element={<Lessons />} />
                <Route path="calcs" element={<EverydayCalcs />} />
                <Route path="life" element={<LifeHelp />} />
                <Route path="shared" element={<SharedExpenses />} />
                <Route path="goals" element={<Goals />} />
                <Route path="tax-folder" element={<TaxFolder />} />
                <Route path="invoices" element={<Invoices />} />
                <Route path="net-worth" element={<NetWorthHistory />} />
                <Route path="bills" element={<Bills />} />
                <Route path="monthly-report" element={<MonthlyReport />} />
                <Route path="budget-vs-actual" element={<BudgetVsActual />} />
                <Route path="money-log" element={<MoneyLog />} />
                <Route path="practice" element={<Practice />} />
                <Route path="device-data" element={<DeviceData />} />
                <Route path="growth-tools" element={<GrowthTools />} />
                <Route path="analysis-lab" element={<AnalysisLab />} />
                <Route path="bookkeeping" element={<Bookkeeping />} />
                <Route path="protection" element={<Protection />} />
                <Route path="life-stages" element={<LifeStages />} />
                <Route path="borrowing" element={<Borrowing />} />
                <Route path="everyday" element={<Everyday />} />
                <Route path="learn" element={<Learning />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFoundSuggest />} />
              </Route>
            </Routes>
            </Suspense>
          </BrowserRouter>
        </DCFModelProvider>
    </ProjectProvider>
  );
}
