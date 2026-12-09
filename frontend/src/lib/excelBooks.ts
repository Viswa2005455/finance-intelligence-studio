/** Workbooks that rebuild an answer in Excel with live formulas: change an input cell and every figure follows.
 * Each one matches the app's own calculation, so an accountant can audit the method, not just the result. */
import type { Cell, Sheet } from './xlsx';

const b = (v: string): Cell => ({ v, bold: true });
const money = (f: string, bold = false): Cell => ({ f, money: true, bold });

/** Loan schedule: PMT for the instalment, then one row per month with the balance carried down. */
export function loanWorkbook(amount: number, ratePct: number, years: number, extraMonthly: number): Sheet[] {
  const months = Math.max(1, Math.min(600, Math.round(years * 12)));
  const rows: Cell[][] = [
    [b('Loan schedule'), 'Change the inputs in column B; everything else is a formula.'],
    ['Amount borrowed', amount],
    ['Interest a year (%)', ratePct],
    ['Term (years)', years],
    ['Extra paid every month', extraMonthly],
    ['Monthly instalment', money('IF(B3=0,B2/(B4*12),PMT(B3/1200,B4*12,-B2))', true)],
    ['Total interest', money(`SUM(C10:C${9 + months})`, true)],
    [],
    [b('Month'), b('Opening balance'), b('Interest'), b('Paid'), b('Principal repaid'), b('Closing balance')],
  ];
  for (let m = 1; m <= months; m++) {
    const r = 9 + m;
    rows.push([m, money(m === 1 ? 'B2' : `F${r - 1}`), money(`B${r}*$B$3/1200`), money(`MIN($B$6+$B$5,B${r}+C${r})`), money(`D${r}-C${r}`), money(`MAX(0,B${r}-E${r})`)]);
  }
  return [{ name: 'Loan', rows, widths: [24, 18, 14, 14, 18, 18] }];
}

/** Retirement fund: first-year spending grown by inflation, the fund as a growing annuity paid at the start of each year, and the monthly saving. */
export function retirementWorkbook(expenses: number, inflationPct: number, yearsToRetire: number, yearsInRetirement: number, preReturnPct: number, postReturnPct: number, saved: number): Sheet[] {
  const rows: Cell[][] = [
    [b('Retirement plan'), 'Inputs in B2 to B8; results below are formulas.'],
    ['Yearly expenses today', expenses],
    ['Inflation a year (%)', inflationPct],
    ['Years until retirement', yearsToRetire],
    ['Years in retirement', yearsInRetirement],
    ['Return until retirement (%)', preReturnPct],
    ['Return during retirement (%)', postReturnPct],
    ['Already saved', saved],
    [],
    ['Expenses in the first retirement year', money('B2*(1+B3/100)^B4', true)],
    ['Growth factor (1+inflation)/(1+return)', { f: '(1+B3/100)/(1+B7/100)' }],
    ['Fund needed at retirement', money('IF(ABS(B11-1)<1E-12,B10*B5,B10*(1-B11^B5)/(1-B11))', true)],
    ['Savings already made, grown to retirement', money('B8*(1+B6/1200)^(B4*12)')],
    ['Save each month', money('IF(B12-B13<=0,0,IF(B6=0,(B12-B13)/(B4*12),(B12-B13)*(B6/1200)/((1+B6/1200)^(B4*12)-1)))', true)],
  ];
  return [{ name: 'Retirement', rows, widths: [42, 20] }];
}

/** Loan offer: the instalment (flat or reducing), fees taken at the start, and the true rate with Excel's RATE function. */
export function loanOfferWorkbook(amount: number, ratePct: number, flat: boolean, years: number, feePct: number, otherFees: number): Sheet[] {
  const rows: Cell[][] = [
    [b('Loan offer decoder'), 'Inputs in B2 to B7.'],
    ['Amount of the loan', amount],
    ['Advertised rate a year (%)', ratePct],
    ['Rate type (1 = flat, 0 = reducing)', flat ? 1 : 0],
    ['Term (years)', years],
    ['Processing fee (%)', feePct],
    ['Other charges taken at the start', otherFees],
    [],
    ['Monthly instalment', money('IF(B4=1,(B2+B2*B3/100*B5)/(B5*12),IF(B3=0,B2/(B5*12),PMT(B3/1200,B5*12,-B2)))', true)],
    ['Fees and charges', money('B2*B6/100+B7')],
    ['Money you actually receive', money('B2-B10')],
    ['Total you repay', money('B9*B5*12')],
    ['True cost of borrowing', money('B12-B11', true)],
    ['True rate a year (monthly rate x 12)', { f: 'RATE(B5*12,-B9,B11)*12', pct: true, bold: true }],
    ['Effective yearly rate (compounded)', { f: '(1+RATE(B5*12,-B9,B11))^12-1', pct: true }],
  ];
  return [{ name: 'Loan offer', rows, widths: [40, 20] }];
}
