import { useState } from 'react';
import { Badge, Callout, Card, Kpi, PageHeader } from '../components/ui';
import { EMPTY_STATS, pickQuiz, record, score, TOPICS, type Question, type Stats, type Topic } from '../lib/quiz';
import { usePersisted } from '../lib/usePersisted';

const SIZE = 5;

/** A short money quiz with the reason behind each answer. Scores stay on this device. */
export function Practice() {
  const [stats, setStats] = usePersisted<Stats>('practice.stats', EMPTY_STATS);
  const [run, setRun] = useState<{ topic: Topic | null; qs: Question[]; answers: (number | null)[]; step: number } | null>(null);
  const [done, setDone] = useState<{ topic: Topic | null; qs: Question[]; answers: (number | null)[] } | null>(null);

  const start = (topic: Topic | null) => {
    const qs = pickQuiz(topic, SIZE, Date.now() % 100000);
    setDone(null); setRun({ topic, qs, answers: qs.map(() => null), step: 0 });
  };
  const choose = (i: number) => { if (run && run.answers[run.step] === null) setRun({ ...run, answers: run.answers.map((a, j) => (j === run.step ? i : a)) }); };
  const next = () => {
    if (!run) return;
    if (run.step + 1 < run.qs.length) { setRun({ ...run, step: run.step + 1 }); return; }
    const r = score(run.qs, run.answers);
    setStats(record(stats, run.topic, r.pct));
    setDone({ topic: run.topic, qs: run.qs, answers: run.answers }); setRun(null);
  };

  return (
    <div className="page">
      <PageHeader title="Practice quiz" badge={<Badge tone="accent">Learn by doing</Badge>}
        subtitle="Five quick questions at a time, each with the reason behind the answer. Your scores stay on this device." />
      {!run && (
        <Card title="Choose a topic" subtitle={`${SIZE} questions per round`}>
          <div className="grid cols-3">
            {[...TOPICS, null].map((t) => {
              const k = t ?? 'Mixed';
              return (
                <button key={k} className="btn" onClick={() => start(t)} aria-label={`Start ${k} quiz`}>
                  {k}{stats.best[k] !== undefined && <span className="faint"> · best {stats.best[k]}%</span>}
                </button>);
            })}
          </div>
        </Card>
      )}
      {run && <Asking run={run} choose={choose} next={next} />}
      {done && <Results done={done} />}
      {!run && <div className="grid cols-2 mt"><Kpi label="Rounds played" value={String(stats.attempts)} /><Kpi label="Best score" value={Object.keys(stats.best).length ? `${Math.max(...Object.values(stats.best))}%` : '—'} /></div>}
      <p className="faint mt" style={{ fontSize: 12.5 }}>General money basics for learning, not personal advice. Rates and rules differ by country and product.</p>
    </div>
  );
}

function Asking({ run, choose, next }: { run: { qs: Question[]; answers: (number | null)[]; step: number }; choose: (i: number) => void; next: () => void }) {
  const q = run.qs[run.step], picked = run.answers[run.step];
  return (
    <Card title={`Question ${run.step + 1} of ${run.qs.length}`} subtitle={q.topic}>
      <p style={{ fontSize: 16, fontWeight: 600, marginTop: 0 }}>{q.q}</p>
      <div className="stack" role="group" aria-label="Answers">
        {q.options.map((o, i) => {
          const right = picked !== null && i === q.answer, wrong = picked === i && i !== q.answer;
          return (
            <button key={i} className="btn" disabled={picked !== null} onClick={() => choose(i)} aria-pressed={picked === i}
              style={{ justifyContent: 'flex-start', textAlign: 'left', ...(right ? { borderColor: '#16a34a' } : wrong ? { borderColor: '#dc2626' } : {}) }}>
              {o}{right && ' ✓'}{wrong && ' ✗'}
            </button>);
        })}
      </div>
      {picked !== null && (
        <div className="mt">
          <Callout tone={picked === q.answer ? 'success' : 'warn'} title={picked === q.answer ? 'Correct' : 'Not quite'}>{q.why}</Callout>
          <button className="btn primary mt" onClick={next}>{run.step + 1 < run.qs.length ? 'Next question' : 'See my score'}</button>
        </div>)}
    </Card>
  );
}

function Results({ done }: { done: { qs: Question[]; answers: (number | null)[] } }) {
  const r = score(done.qs, done.answers);
  return (
    <div className="stack">
      <div className="grid cols-3"><Kpi label="Score" value={`${r.correct} of ${r.total}`} /><Kpi label="Percent" value={`${r.pct}%`} /><Kpi label="Result" value={r.level} /></div>
      {r.missed.length > 0 && (
        <Card title="Worth another look">
          <ul className="summary-list">{done.qs.filter((q) => r.missed.includes(q.id)).map((q) => <li key={q.id}><b>{q.q}</b> {q.options[q.answer]}. {q.why}</li>)}</ul>
        </Card>)}
      {r.missed.length === 0 && <Callout tone="success" title="Full marks">Try another topic, or the mixed round.</Callout>}
    </div>
  );
}
