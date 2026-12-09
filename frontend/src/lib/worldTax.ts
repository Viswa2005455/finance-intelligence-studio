/** Income tax on a salary in 20 of the world's most populous countries and largest economies. Each country carries its
 * bands, the main allowance applied automatically, how and when to file, and where the figures came from. These are
 * estimates for one employed person with no other income; the notes say what is left out. Rates change every year:
 * each pack shows the year it covers and the month it was last reviewed. */

export interface Band { upTo: number | null; rate: number }
export interface Adjustment { label: string; amount: number }
export interface Country {
  code: string; name: string; currency: string; people: string; year: string;
  /** null = a filing guide only; the tax depends on too many personal facts to estimate fairly here. */
  bands: Band[] | null;
  /** 'month': the law sets monthly bands; the yearly income is split into 12 equal months. */
  period?: 'year' | 'month';
  allowance?: { label: string; amount: (gross: number) => number };
  adjust?: (x: { gross: number; taxable: number; tax: number }) => Adjustment[];
  notes: string[];
  filing: { deadline: string; how: string; portal: string; url: string; who: string };
  source: { name: string; url: string };
  /** true: checked this month against the tax authority or a Big Four tax summary; false: from the published law as we know it, please verify. */
  checked: boolean;
  reviewed: string;
}

const REVIEWED = 'Dec 2026';
const pct = (n: number) => n / 100;

const LIST: Country[] = [
  {
    code: 'IN', name: 'India', currency: 'INR', people: '1.45 billion', year: 'FY 2025-26 (new regime)', checked: false, reviewed: REVIEWED,
    bands: [{ upTo: 400000, rate: 0 }, { upTo: 800000, rate: pct(5) }, { upTo: 1200000, rate: pct(10) }, { upTo: 1600000, rate: pct(15) },
      { upTo: 2000000, rate: pct(20) }, { upTo: 2400000, rate: pct(25) }, { upTo: null, rate: pct(30) }],
    allowance: { label: 'Standard deduction for salaried people', amount: () => 75000 },
    adjust: ({ taxable, tax }) => {
      const out: Adjustment[] = [];
      let t = tax;
      if (taxable <= 1200000 && t > 0) { out.push({ label: 'Rebate under section 87A (taxable income up to ₹12 lakh)', amount: -t }); t = 0; }
      else if (taxable > 1200000 && t > taxable - 1200000) { out.push({ label: 'Marginal relief (tax cannot exceed income above ₹12 lakh)', amount: -(t - (taxable - 1200000)) }); t = taxable - 1200000; }
      if (t > 0) out.push({ label: 'Health and education cess (4%)', amount: t * 0.04 });
      return out;
    },
    notes: ['Surcharge on income above ₹50 lakh is not included.', 'For the old regime, deductions such as 80C and HRA, and business income, use the full Income Tax page.'],
    filing: { deadline: '31 July (15 September if your accounts are audited)', how: 'File ITR-1 or ITR-2 online after checking Form 26AS and the AIS.', portal: 'Income Tax e-filing portal', url: 'https://www.incometax.gov.in', who: 'Anyone whose income is above the basic exemption limit, and some others (for example with foreign assets).' },
    source: { name: 'Income Tax Department', url: 'https://www.incometax.gov.in' },
  },
  {
    code: 'CN', name: 'China', currency: 'CNY', people: '1.41 billion', year: '2026', checked: false, reviewed: REVIEWED,
    bands: [{ upTo: 36000, rate: pct(3) }, { upTo: 144000, rate: pct(10) }, { upTo: 300000, rate: pct(20) }, { upTo: 420000, rate: pct(25) },
      { upTo: 660000, rate: pct(30) }, { upTo: 960000, rate: pct(35) }, { upTo: null, rate: pct(45) }],
    allowance: { label: 'Standard deduction (¥5,000 a month)', amount: () => 60000 },
    notes: ['Social insurance and housing fund contributions, and special deductions (children, elderly parents, housing, education), lower the tax further: add them under "Other deductions".'],
    filing: { deadline: '1 March to 30 June of the following year', how: 'Do the annual reconciliation in the Individual Income Tax (个人所得税) app; the employer withholds monthly.', portal: 'Individual Income Tax app / e-tax site', url: 'https://etax.chinatax.gov.cn', who: 'People owed a refund, or who owe more than ¥400 after withholding, or have income from several sources.' },
    source: { name: 'State Taxation Administration', url: 'https://www.chinatax.gov.cn' },
  },
  {
    code: 'US', name: 'United States', currency: 'USD', people: '340 million', year: 'Tax year 2026 (single filer, federal)', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 12400, rate: pct(10) }, { upTo: 50400, rate: pct(12) }, { upTo: 105700, rate: pct(22) }, { upTo: 201775, rate: pct(24) },
      { upTo: 256225, rate: pct(32) }, { upTo: 640600, rate: pct(35) }, { upTo: null, rate: pct(37) }],
    allowance: { label: 'Standard deduction (single)', amount: () => 16100 },
    notes: ['Federal income tax only. State and city income tax, Social Security and Medicare are not included.', 'Married couples filing jointly have wider bands.'],
    filing: { deadline: '15 April 2027 for tax year 2026', how: 'File Form 1040 online with IRS Free File, Direct File where offered, or a paid preparer; attach your W-2.', portal: 'IRS', url: 'https://www.irs.gov/filing', who: 'Most people whose income is above the standard deduction.' },
    source: { name: 'IRS, Revenue Procedure 2025-32', url: 'https://www.irs.gov/newsroom' },
  },
  {
    code: 'ID', name: 'Indonesia', currency: 'IDR', people: '283 million', year: '2026', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 60e6, rate: pct(5) }, { upTo: 250e6, rate: pct(15) }, { upTo: 500e6, rate: pct(25) }, { upTo: 5e9, rate: pct(30) }, { upTo: null, rate: pct(35) }],
    allowance: { label: 'Non-taxable income for a single person (PTKP) plus 5% job-cost deduction (up to Rp6 million)', amount: (g) => 54e6 + Math.min(g * 0.05, 6e6) },
    notes: ['The single-person allowance (PTKP) of Rp54 million is from the current regulation as we know it; it is higher for married people and each dependant.', 'Pension contributions you pay are also deductible: add them under "Other deductions".'],
    filing: { deadline: '31 March of the following year', how: 'File the annual SPT 1770 S or SS online in Coretax with the 1721-A1 slip from your employer.', portal: 'Coretax DJP', url: 'https://www.pajak.go.id', who: 'Every person with a tax number (NPWP / NIK).' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/indonesia/individual/taxes-on-personal-income' },
  },
  {
    code: 'PK', name: 'Pakistan', currency: 'PKR', people: '251 million', year: 'Tax year 2026 (salaried)', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 600000, rate: 0 }, { upTo: 1200000, rate: pct(1) }, { upTo: 2200000, rate: pct(11) }, { upTo: 3200000, rate: pct(20) },
      { upTo: 4100000, rate: pct(25) }, { upTo: 5600000, rate: pct(29) }, { upTo: 7000000, rate: pct(32) }, { upTo: null, rate: pct(35) }],
    notes: ['These are the rates for salaried people; business income has different bands.', 'A surcharge applies to very high incomes and is not included.'],
    filing: { deadline: '30 September', how: 'File the return and wealth statement online in IRIS, or with the Tax Asaan app.', portal: 'FBR IRIS', url: 'https://iris.fbr.gov.pk', who: 'Anyone with taxable income; filing also puts you on the Active Taxpayer List, which lowers other withholding taxes.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/pakistan/individual/taxes-on-personal-income' },
  },
  {
    code: 'NG', name: 'Nigeria', currency: 'NGN', people: '233 million', year: '2026 (Nigeria Tax Act 2025)', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 800000, rate: 0 }, { upTo: 3000000, rate: pct(15) }, { upTo: 12000000, rate: pct(18) }, { upTo: 25000000, rate: pct(21) },
      { upTo: 50000000, rate: pct(23) }, { upTo: null, rate: pct(25) }],
    notes: ['Rent relief (20% of rent paid, up to ₦500,000), pension and health contributions reduce the taxable income: add them under "Other deductions".'],
    filing: { deadline: '31 March of the following year', how: 'File the annual return with the tax authority of the state you live in (for example LIRS eTax in Lagos); employers deduct PAYE monthly.', portal: 'State internal revenue service', url: 'https://www.firs.gov.ng', who: 'Every employed and self-employed person.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income' },
  },
  {
    code: 'BR', name: 'Brazil', currency: 'BRL', people: '212 million', year: '2026 (monthly table)', checked: false, reviewed: REVIEWED, period: 'month',
    bands: [{ upTo: 2428.80, rate: 0 }, { upTo: 2826.65, rate: pct(7.5) }, { upTo: 3751.05, rate: pct(15) }, { upTo: 4664.68, rate: pct(22.5) }, { upTo: null, rate: pct(27.5) }],
    allowance: { label: 'Simplified monthly discount (R$607.20)', amount: () => 607.20 },
    adjust: ({ gross, tax }) => {
      if (tax <= 0) return [];
      const cut = gross <= 5000 ? tax : gross <= 7350 ? Math.min(tax, Math.max(0, 978.62 - 0.133145 * gross)) : 0;
      return cut > 0 ? [{ label: 'Reduction for monthly income up to R$7,350 (2026 law)', amount: -cut }] : [];
    },
    notes: ['The yearly income is split into 12 equal months, as the law sets monthly bands. The 13th salary is taxed separately and is not included.', 'The 2026 reduction (no tax up to R$5,000 a month, tapering to R$7,350) is from the 2025 law as we know it: verify on the Receita Federal site.', 'Social security (INSS) is deductible and is not included.'],
    filing: { deadline: 'Mid-March to the end of May (DIRPF)', how: 'File the annual declaration (DIRPF) with the pre-filled return on the Receita Federal site or the Meu Imposto de Renda app.', portal: 'Receita Federal', url: 'https://www.gov.br/receitafederal', who: 'People whose taxable income in the year was above the yearly limit, and others such as those with large assets.' },
    source: { name: 'Receita Federal monthly table', url: 'https://www.gov.br/receitafederal' },
  },
  {
    code: 'BD', name: 'Bangladesh', currency: 'BDT', people: '174 million', year: 'Income year 2025-26', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 400000, rate: 0 }, { upTo: 700000, rate: pct(10) }, { upTo: 1100000, rate: pct(15) }, { upTo: 1600000, rate: pct(20) },
      { upTo: 3600000, rate: pct(25) }, { upTo: null, rate: pct(30) }],
    adjust: ({ tax }) => (tax > 0 && tax < 5000 ? [{ label: 'Minimum tax (Tk 5,000)', amount: 5000 - tax }] : []),
    notes: ['The tax-free amount is Tk 400,000 for most people; it is higher for women and people aged 65 or more (Tk 450,000), people with disabilities and third-gender people (Tk 525,000) and war-wounded freedom fighters (Tk 550,000).', 'Part of a salary is exempt (a share of the income up to a cap): add it under "Other deductions". Investment rebates are not included.'],
    filing: { deadline: '30 November', how: 'File online in the NBR e-Return system with your TIN.', portal: 'NBR e-Return', url: 'https://etaxnbr.gov.bd', who: 'People with taxable income, and people who need proof of return for loans, licences and other services.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/bangladesh/individual/taxes-on-personal-income' },
  },
  {
    code: 'RU', name: 'Russia', currency: 'RUB', people: '144 million', year: '2026', checked: false, reviewed: REVIEWED,
    bands: [{ upTo: 2.4e6, rate: pct(13) }, { upTo: 5e6, rate: pct(15) }, { upTo: 20e6, rate: pct(18) }, { upTo: 50e6, rate: pct(20) }, { upTo: null, rate: pct(22) }],
    notes: ['Rates for tax residents. Social, property and investment deductions are claimed on the 3-NDFL return: add them under "Other deductions".'],
    filing: { deadline: '30 April of the following year (3-NDFL)', how: 'The employer withholds tax; file 3-NDFL in the taxpayer personal account only for other income or to claim deductions.', portal: 'Federal Tax Service personal account', url: 'https://www.nalog.gov.ru', who: 'People with income not taxed by an employer, and anyone claiming a deduction.' },
    source: { name: 'Federal Tax Service', url: 'https://www.nalog.gov.ru' },
  },
  {
    code: 'MX', name: 'Mexico', currency: 'MXN', people: '131 million', year: '2026 annual table', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 10135.11, rate: pct(1.92) }, { upTo: 86022.11, rate: pct(6.4) }, { upTo: 151176.19, rate: pct(10.88) }, { upTo: 175735.66, rate: pct(16) },
      { upTo: 210403.69, rate: pct(17.92) }, { upTo: 424353.97, rate: pct(21.36) }, { upTo: 668840.14, rate: pct(23.52) }, { upTo: 1276925.98, rate: pct(30) },
      { upTo: 1702567.97, rate: pct(32) }, { upTo: 5107703.92, rate: pct(34) }, { upTo: null, rate: pct(35) }],
    notes: ['The employment subsidy for low wages and personal deductions (medical, school fees, mortgage interest) are not included.'],
    filing: { deadline: '30 April of the following year', how: 'File the annual declaration online on the SAT portal with your RFC and e.firma or password; much of it is pre-filled.', portal: 'SAT', url: 'https://www.sat.gob.mx', who: 'People with more than one employer, income above MXN 400,000, or other income; others may file to claim a refund.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/mexico/individual/taxes-on-personal-income' },
  },
  {
    code: 'JP', name: 'Japan', currency: 'JPY', people: '124 million', year: '2026 (national tax)', checked: false, reviewed: REVIEWED,
    bands: [{ upTo: 1.95e6, rate: pct(5) }, { upTo: 3.3e6, rate: pct(10) }, { upTo: 6.95e6, rate: pct(20) }, { upTo: 9e6, rate: pct(23) },
      { upTo: 18e6, rate: pct(33) }, { upTo: 40e6, rate: pct(40) }, { upTo: null, rate: pct(45) }],
    allowance: {
      label: 'Employment income deduction plus basic deduction (¥580,000)',
      amount: (g) => (g <= 1.9e6 ? 650000 : g <= 3.6e6 ? g * 0.3 + 80000 : g <= 6.6e6 ? g * 0.2 + 440000 : g <= 8.5e6 ? g * 0.1 + 1.1e6 : 1.95e6) + 580000,
    },
    adjust: ({ tax, taxable }) => [
      ...(tax > 0 ? [{ label: 'Reconstruction surtax (2.1% of national tax)', amount: tax * 0.021 }] : []),
      ...(taxable > 0 ? [{ label: 'Local inhabitant tax (about 10% of taxable income)', amount: taxable * 0.1 }] : []),
    ],
    notes: ['The deductions follow the 2025 reform as we know it: verify on the National Tax Agency site.', 'Social insurance premiums are fully deductible and usually about 15% of salary: add them under "Other deductions".'],
    filing: { deadline: '16 February to 15 March', how: 'Most employees need not file: the employer settles the tax in the year-end adjustment. Others file online with e-Tax.', portal: 'National Tax Agency e-Tax', url: 'https://www.e-tax.nta.go.jp', who: 'People earning over ¥20 million, with side income over ¥200,000, or claiming medical or donation deductions.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/japan/individual/taxes-on-personal-income' },
  },
  {
    code: 'PH', name: 'Philippines', currency: 'PHP', people: '116 million', year: '2023 onwards', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 250000, rate: 0 }, { upTo: 400000, rate: pct(15) }, { upTo: 800000, rate: pct(20) }, { upTo: 2e6, rate: pct(25) }, { upTo: 8e6, rate: pct(30) }, { upTo: null, rate: pct(35) }],
    notes: ['The 13th-month pay and other benefits up to ₱90,000, and SSS, PhilHealth and Pag-IBIG contributions, are not taxed: add them under "Other deductions".'],
    filing: { deadline: '15 April', how: 'Employees with one employer usually need not file (substituted filing with BIR Form 2316). Others file Form 1700 or 1701 with eBIRForms or eFPS.', portal: 'Bureau of Internal Revenue', url: 'https://www.bir.gov.ph', who: 'People with several employers, mixed income, or self-employment.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/philippines/individual/taxes-on-personal-income' },
  },
  {
    code: 'VN', name: 'Vietnam', currency: 'VND', people: '101 million', year: '2026 (new five-band table)', checked: false, reviewed: REVIEWED,
    bands: [{ upTo: 120e6, rate: pct(5) }, { upTo: 360e6, rate: pct(10) }, { upTo: 720e6, rate: pct(20) }, { upTo: 1.2e9, rate: pct(30) }, { upTo: null, rate: pct(35) }],
    allowance: { label: 'Personal deduction (₫15.5 million a month)', amount: () => 186e6 },
    notes: ['The five-band table and the personal deduction are from the 2025 law changes as we know them: verify on the General Department of Taxation site.', 'Each dependant adds a further deduction, and compulsory insurance is deductible: add them under "Other deductions".'],
    filing: { deadline: 'Last day of April (fourth month after the year end)', how: 'Authorise your employer to finalise, or file the finalisation return yourself on the eTax portal or the eTax Mobile app.', portal: 'eTax', url: 'https://thuedientu.gdt.gov.vn', who: 'People with income from several sources or owed a refund.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/vietnam/individual/taxes-on-personal-income' },
  },
  {
    code: 'EG', name: 'Egypt', currency: 'EGP', people: '117 million', year: '2026', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 40000, rate: 0 }, { upTo: 55000, rate: pct(10) }, { upTo: 70000, rate: pct(15) }, { upTo: 200000, rate: pct(20) },
      { upTo: 400000, rate: pct(22.5) }, { upTo: 1200000, rate: pct(25) }, { upTo: null, rate: pct(27.5) }],
    allowance: { label: 'Personal exemption for salaried people', amount: () => 20000 },
    notes: ['At higher incomes Egypt removes the lower bands, so the real tax is higher than shown here for large salaries.', 'Social insurance contributions are deductible: add them under "Other deductions".'],
    filing: { deadline: '31 March (employers settle salaried tax)', how: 'Employers withhold and file for salaried staff; others file on the Egyptian Tax Authority e-filing portal.', portal: 'Egyptian Tax Authority', url: 'https://www.eta.gov.eg', who: 'People with non-salary income or several employers.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/egypt/individual/taxes-on-personal-income' },
  },
  {
    code: 'DE', name: 'Germany', currency: 'EUR', people: '84 million', year: '2025', checked: true, reviewed: REVIEWED, bands: null,
    notes: ['Germany uses a smooth formula, not bands: 0% up to €12,096, rising from 14% to 42% up to €68,429, 42% up to €277,825 and 45% above (single person, 2025).', 'Solidarity surcharge now applies only to high earners; church tax (8 or 9%) applies to members.', 'Use the official Federal Ministry of Finance calculator for an exact figure.'],
    filing: { deadline: '31 July of the following year (later with a tax adviser)', how: 'File the Einkommensteuererklärung online with ELSTER.', portal: 'ELSTER', url: 'https://www.elster.de', who: 'Required in some cases (for example two jobs or tax class III/V); many others file to get a refund.' },
    source: { name: 'PwC Worldwide Tax Summaries', url: 'https://taxsummaries.pwc.com/germany/individual/taxes-on-personal-income' },
  },
  {
    code: 'TR', name: 'Türkiye', currency: 'TRY', people: '86 million', year: '2026', checked: false, reviewed: REVIEWED, bands: null,
    notes: ['Rates rise from 15% to 40% in five bands, and the band limits are raised every year with inflation, with different limits for wages.', 'Employees with a single employer are taxed at source and usually do not file.'],
    filing: { deadline: '1 to 31 March', how: 'File online with the pre-filled return (Hazır Beyan) on the Revenue Administration site.', portal: 'GİB Hazır Beyan', url: 'https://hazirbeyan.gib.gov.tr', who: 'People with income beyond a single salary, such as rent or several employers above the limit.' },
    source: { name: 'Revenue Administration (GİB)', url: 'https://www.gib.gov.tr' },
  },
  {
    code: 'GB', name: 'United Kingdom', currency: 'GBP', people: '69 million', year: '2026/27 (England, Wales, Northern Ireland)', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 37700, rate: pct(20) }, { upTo: 125140, rate: pct(40) }, { upTo: null, rate: pct(45) }],
    allowance: { label: 'Personal allowance (£12,570, reduced by £1 for every £2 over £100,000)', amount: (g) => Math.max(0, 12570 - Math.max(0, g - 100000) / 2) },
    notes: ['National Insurance is not included. Scotland has its own bands.'],
    filing: { deadline: '31 January 2028 for 2026/27 (online)', how: 'Most employees pay through PAYE and need not file. Others register for Self Assessment and file online.', portal: 'GOV.UK Self Assessment', url: 'https://www.gov.uk/self-assessment-tax-returns', who: 'Self-employed people, landlords, people earning over £150,000 and some others.' },
    source: { name: 'GOV.UK / PwC Worldwide Tax Summaries', url: 'https://www.gov.uk/income-tax-rates' },
  },
  {
    code: 'FR', name: 'France', currency: 'EUR', people: '68 million', year: '2026', checked: false, reviewed: REVIEWED, bands: null,
    notes: ['Rates are 0%, 11%, 30%, 41% and 45%, applied per household "share" (quotient familial), so the tax depends on marriage and children.', 'Tax is withheld at source from salaries; the yearly return settles the final amount.'],
    filing: { deadline: 'May to early June (dates depend on the département)', how: 'Check and sign the pre-filled return in your personal space on impots.gouv.fr.', portal: 'impots.gouv.fr', url: 'https://www.impots.gouv.fr', who: 'Every tax-resident household.' },
    source: { name: 'Direction générale des Finances publiques', url: 'https://www.impots.gouv.fr' },
  },
  {
    code: 'CA', name: 'Canada', currency: 'CAD', people: '41 million', year: '2026 (federal)', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 58523, rate: pct(14) }, { upTo: 117045, rate: pct(20.5) }, { upTo: 181440, rate: pct(26) }, { upTo: 258482, rate: pct(29) }, { upTo: null, rate: pct(33) }],
    allowance: { label: 'Basic personal amount (about $16,450, taken as a deduction)', amount: () => 16452 },
    notes: ['Federal tax only: provincial tax (about 5% to 25% more) and CPP / EI contributions are not included.', 'The basic personal amount is really a 14% credit; treating it as a deduction gives the same result for most people.'],
    filing: { deadline: '30 April (15 June if self-employed, but tax is still due 30 April)', how: 'File online with NETFILE-certified software, or use Auto-fill my return in My Account.', portal: 'Canada Revenue Agency', url: 'https://www.canada.ca/en/revenue-agency.html', who: 'Anyone who owes tax, wants a refund or benefits such as the GST/HST credit.' },
    source: { name: 'Canada Revenue Agency / PwC', url: 'https://www.canada.ca/en/revenue-agency.html' },
  },
  {
    code: 'AU', name: 'Australia', currency: 'AUD', people: '27 million', year: '2026/27 (residents)', checked: true, reviewed: REVIEWED,
    bands: [{ upTo: 18200, rate: 0 }, { upTo: 45000, rate: pct(15) }, { upTo: 135000, rate: pct(30) }, { upTo: 190000, rate: pct(37) }, { upTo: null, rate: pct(45) }],
    adjust: ({ taxable }) => (taxable > 0 ? [{ label: 'Medicare levy (2%)', amount: taxable * 0.02 }] : []),
    notes: ['The low-income Medicare reduction and the Medicare levy surcharge are not included.'],
    filing: { deadline: '31 October (later through a registered tax agent)', how: 'Lodge online with myTax through myGov; most figures are pre-filled from your employer.', portal: 'ATO myTax', url: 'https://www.ato.gov.au', who: 'Most people who had tax withheld during the year.' },
    source: { name: 'Australian Taxation Office', url: 'https://www.ato.gov.au/tax-rates-and-codes' },
  },
];

const headcount = (p: string) => parseFloat(p) * (/billion/.test(p) ? 1e9 : 1e6);
/** Largest population first. */
export const COUNTRIES: Country[] = [...LIST].sort((a, b) => headcount(b.people) - headcount(a.people));

export const countryByCode = (code: string) => COUNTRIES.find((c) => c.code === code);

export interface TaxResult {
  gross: number; allowance: number; other: number; taxable: number;
  rows: { from: number; to: number | null; rate: number; amount: number; tax: number }[];
  base: number; adjustments: Adjustment[]; total: number; effective: number; marginal: number; takeHome: number;
}

function bandTax(bands: Band[], taxable: number) {
  const rows: TaxResult['rows'] = [];
  let from = 0;
  let marginal = 0;
  for (const b of bands) {
    const top = b.upTo ?? Infinity;
    const amount = Math.max(0, Math.min(taxable, top) - from);
    if (taxable > from) marginal = b.rate;
    rows.push({ from, to: b.upTo, rate: b.rate, amount, tax: amount * b.rate });
    from = top;
    if (from === Infinity) break;
  }
  return { rows, base: rows.reduce((s, r) => s + r.tax, 0), marginal };
}

/** Yearly tax for a yearly gross income, with "other" deductions the person adds. Returns null for guide-only countries. */
export function worldTax(c: Country, grossYear: number, otherDeductions = 0): TaxResult | null {
  if (!c.bands || !Number.isFinite(grossYear) || grossYear < 0) return null;
  const k = c.period === 'month' ? 12 : 1;
  const gross = grossYear / k;
  const allowance = Math.min(gross, c.allowance?.amount(gross) ?? 0);
  const other = Math.min(gross - allowance, Math.max(0, otherDeductions / k));
  const taxable = Math.max(0, gross - allowance - other);
  const { rows, base, marginal } = bandTax(c.bands, taxable);
  const adjustments = c.adjust?.({ gross, taxable, tax: base }) ?? [];
  const total = Math.max(0, base + adjustments.reduce((s, a) => s + a.amount, 0));
  const scale = (n: number) => n * k;
  return {
    gross: grossYear, allowance: scale(allowance), other: scale(other), taxable: scale(taxable),
    rows: rows.map((r) => ({ from: scale(r.from), to: r.to === null ? null : scale(r.to), rate: r.rate, amount: scale(r.amount), tax: scale(r.tax) })),
    base: scale(base), adjustments: adjustments.map((a) => ({ label: a.label, amount: scale(a.amount) })),
    total: scale(total), effective: grossYear > 0 ? scale(total) / grossYear : 0, marginal, takeHome: grossYear - scale(total),
  };
}

/** Money in the country's own currency, for example "₹12,00,000" in India and "$100,000" in the US. */
export function money(v: number, currency: string, code?: string): string {
  const loc = code === 'IN' ? 'en-IN' : 'en-US';
  try { return new Intl.NumberFormat(loc, { style: 'currency', currency, maximumFractionDigits: 0 }).format(v); }
  catch { return `${currency} ${Math.round(v).toLocaleString(loc)}`; }
}
