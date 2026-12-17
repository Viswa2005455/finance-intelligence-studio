/** About Finlight: version, what changed, what the app does not do, known issues and where its rules come from. */
import { Badge, Callout, Card, PageHeader } from '../components/ui';
import { AccessibilityStatement, NetworkCheck } from '../components/TrustPanels';
import { CHANGELOG, KNOWN_ISSUES, NOT_DOING, SOURCES, VERSION, rulesNote } from '../lib/about';

export function About() {
  return (
    <div className="page">
      <PageHeader title="About Finlight" badge={<Badge tone="accent">Version {VERSION}</Badge>} subtitle="What changed, what it does not do, what is not working yet, and where its rules come from." />
      <Card title="What it does not do"><ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{NOT_DOING.map((x) => <li key={x}>{x}</li>)}</ul></Card>
      <NetworkCheck />
      <AccessibilityStatement />
      <Card title="Known issues"><ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{KNOWN_ISSUES.map((x) => <li key={x}>{x}</li>)}</ul></Card>
      <Card title="What is new">{CHANGELOG.map((c) => <div key={c.when}><h3 style={{ margin: '8px 0 4px', fontSize: 15 }}>{c.when}</h3><ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{c.items.map((i) => <li key={i}>{i}</li>)}</ul></div>)}</Card>
      <Card title="Where the rules come from">
        <Callout tone="warn">{rulesNote} Check anything important with a qualified professional.</Callout>
        <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{SOURCES.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.name}</a>: {s.for}</li>)}</ul>
      </Card>
    </div>
  );
}
