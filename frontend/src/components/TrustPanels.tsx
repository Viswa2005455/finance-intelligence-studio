/** Shows, from this very page load, which web addresses the page has contacted, plus the keyboard shortcuts and accessibility statement. */
import { Callout, Card } from './ui';

export function hostsContacted(entries: { name: string }[], here: string): { host: string; count: number }[] {
  const m = new Map<string, number>();
  for (const e of entries) { try { const h = new URL(e.name, `https://${here}`).host; m.set(h, (m.get(h) ?? 0) + 1); } catch { /* not a URL */ } }
  return [...m.entries()].map(([host, count]) => ({ host, count })).sort((a, b) => b.count - a.count);
}
export function NetworkCheck() {
  const list = hostsContacted(typeof performance !== 'undefined' ? performance.getEntriesByType('resource') : [], location.host);
  const outside = list.filter((h) => h.host !== location.host);
  return (
    <Card title="What this page contacted" subtitle="Read from your browser for this visit, not from a promise.">
      {outside.length === 0 ? <Callout tone="success">Only this site's own address ({location.host}) was contacted. No outside servers.</Callout> : <Callout tone="warn">Outside addresses contacted: {outside.map((h) => `${h.host} (${h.count})`).join(', ')}.</Callout>}
      <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{list.map((h) => <li key={h.host}>{h.host}: {h.count} files</li>)}</ul>
    </Card>
  );
}
const SHORTCUTS: [string, string][] = [['Ctrl K or Cmd K', 'Search every page and action'], ['Enter in the quick box', 'Add the typed entry'], ['Tab and Shift Tab', 'Move between fields and buttons'], ['Esc', 'Close a dialog or the search'], ['Space', 'Tick a checkbox or press a button']];
export function Shortcuts() {
  return <Card title="Keyboard shortcuts"><dl style={{ margin: 0 }}>{SHORTCUTS.map(([k, v]) => <div key={k} className="row" style={{ gap: 10, padding: '3px 0' }}><dt><kbd>{k}</kbd></dt><dd style={{ margin: 0 }}>{v}</dd></div>)}</dl></Card>;
}
export function AccessibilityStatement() {
  return (
    <Card title="Accessibility statement">
      <p style={{ marginTop: 0 }}>Finlight aims to work for everyone: with a keyboard only, with a screen reader, on small phones, with large text, in high contrast and with reduced motion. Automated checks run on every page for colour contrast, labels and headings, and layout tests run on phones.</p>
      <p>These checks do not find everything. If something is hard to use, please say so with the feedback button, naming the page and what you were doing.</p>
      <p style={{ marginBottom: 0 }}>Reading help is in Settings under My display: dyslexia-friendly font, wide line spacing, larger buttons, sepia colours and a left-handed layout.</p>
    </Card>
  );
}
