import { Callout, Card, NumberField } from './ui';
import type { Bill } from '../lib/bills';
import { fmtMoney } from '../lib/format';
import { payments, plan } from '../lib/payPlan';
import type { DebtItem } from '../lib/portfolio';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

/** Bills and EMIs for the next 90 days against the cash and salary you type, with the first day money runs short. */
export function PayPlan({ todayISO }: { todayISO: string }) {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [bills] = usePersisted<Bill[]>('bills.list', []);
  const [debts] = usePersisted<DebtItem[]>('holdings.debts', []);
  const [cash, setCash] = usePersisted<number | null>('payplan.cash', null);
  const [salary, setSalary] = usePersisted<number | null>('payplan.salary', null);
  const [salaryDay, setSalaryDay] = usePersisted<number | null>('today.salaryDay', null);
  const pay = payments(bills, debts, todayISO);
  const p = plan(pay, todayISO, { cash: cash ?? 0, salary: salary ?? 0, salaryDay });
  return (
    <Card title="Next 90 days" subtitle="Every bill and loan payment due, and whether your money covers it. Figures you type stay on this device.">
      <div className="grid cols-3">
        <NumberField label="Money available now" value={cash} min={0} onChange={setCash} />
        <NumberField label="Salary each month" value={salary} min={0} onChange={setSalary} />
        <NumberField label="Salary day (1 to 31)" value={salaryDay} min={1} max={31} onChange={setSalaryDay} />
      </div>
      {pay.length === 0 ? <p className="faint">Nothing due in the next 90 days. Add bills here, or loans with an EMI and due day under Holdings and debts.</p> : (
        <>
          <p role="status">{pay.length} payments, {fmt(p.total)} in all.</p>
          {cash === null ? <p className="faint">Type the money you have now to check for a shortfall.</p>
            : p.firstShort ? <Callout tone="warn" title="Money runs short">On {p.firstShort.date} your balance would be {fmt(p.firstShort.balance)}. Plan before then.</Callout>
            : <Callout tone="success">Your money covers every payment in the next 90 days{p.lowest ? `. The lowest point is ${fmt(p.lowest.balance)} on ${p.lowest.date}` : ''}.</Callout>}
          <ul style={{ fontSize: 14 }}>{p.days.slice(0, 40).map((d) => <li key={d.date}>{d.date}: {[...d.items.map((x) => `${x.name} ${fmt(x.amount)}`), d.income ? `salary +${fmt(d.income)}` : ''].filter(Boolean).join(', ')} <span className="faint">(balance {fmt(d.balance)})</span></li>)}</ul>
        </>)}
    </Card>
  );
}
