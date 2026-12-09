import { Activity, Code2 } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Disclosure, Skeleton, Tabs } from '../components/ui';
import { save } from '../lib/storage';
import { PageTranslator } from '../components/PageTranslator';
import { useT } from '../lib/settings';

const Calculators = lazy(() => import('./Calculators').then((m) => ({ default: m.Calculators })));
const Investing = lazy(() => import('./Investing').then((m) => ({ default: m.Investing })));

/** The everyday calculators and investing tools, open to anyone without an account. Inputs stay in this browser. */
/** Read once from the address: ?embed=1 shows the tools alone for another website, ?tool=inv opens Investing Tools and
 * ?tab=emi (any tab name) opens that calculator. */
function readParams() {
  const q = new URLSearchParams(window.location.search);
  const which: 'calc' | 'inv' = q.get('tool') === 'inv' ? 'inv' : 'calc';
  const tab = q.get('tab');
  if (tab && /^[a-z]{2,12}$/.test(tab)) save(which === 'inv' ? 'fis.inv.tab' : 'fis.calc.tab', tab);
  return { embed: q.get('embed') === '1', which };
}

export function FreeTools() {
  const [params] = useState(readParams);
  const [which, setWhich] = useState<'calc' | 'inv'>(params.which);
  const t = useT();
  if (params.embed) {
    return (
      <div className="free-tools embed">
        <main className="free-main">
          <Suspense fallback={<Skeleton h={300} />}>{which === 'calc' ? <Calculators /> : <Investing />}</Suspense>
          <p className="embed-credit faint">Made with <a href="/free" target="_blank" rel="noopener">Finlight</a>. Runs in your browser; nothing you type is sent anywhere.</p>
        </main>
      </div>
    );
  }
  const snippet = `<iframe src="${window.location.origin}/free?embed=1&tool=${which}" title="Finlight calculators" width="100%" height="900" style="border:0" loading="lazy"></iframe>`;
  return (
    <div className="free-tools">
      <PageTranslator />
      <header className="free-top">
        <a href="/" className="brand" style={{ textDecoration: 'none' }}>
          <span className="brand-mark"><Activity size={18} /></span>
          <span><b>Finlight</b><small style={{ display: 'block' }}>Free tools, no sign-up</small></span>
        </a>
        <a href="/" className="btn primary sm">Sign in or create a free account</a>
      </header>
      <main className="free-main">
        <p className="faint" style={{ margin: '0 0 12px' }}>Everything here runs in your browser and nothing you type is sent anywhere. An account adds uploads, statements, ratios, valuation, reports and saved projects.</p>
        <Tabs label="Free tools" value={which} onChange={setWhich} options={[{ value: 'calc', label: t('Calculators') }, { value: 'inv', label: t('Investing Tools') }]} />
        <Suspense fallback={<Skeleton h={300} />}>{which === 'calc' ? <Calculators /> : <Investing />}</Suspense>
        <div className="mt">
          <Disclosure title="Put these calculators on your own website" icon={<Code2 size={16} />}>
            <p className="faint" style={{ marginTop: 0 }}>Copy this code into any web page. Add <code>&amp;tab=</code> and a tab name to open one calculator. Visitors’ figures stay in their own browser.</p>
            <textarea className="input mono" readOnly rows={3} value={snippet} aria-label="Code to embed the calculators" onFocus={(e) => e.currentTarget.select()} />
          </Disclosure>
        </div>
      </main>
    </div>
  );
}
