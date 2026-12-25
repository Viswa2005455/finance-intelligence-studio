import { FolderOpen, History, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useProjects } from '../lib/project';
import { diffVersions, type Change } from '../lib/versionDiff';
import { useToast } from '../lib/toast';
import { Modal } from './Modal';
import { Badge, Callout, Field, Skeleton } from './ui';

export type SavedKind = 'dcf' | 'scenarios' | 'budget' | 'statements' | 'cash_budget' | 'variance' | 'ratios' | 'forecast' | 'investment'
  | 'costing' | 'accounting' | 'investments' | 'income_tax' | 'gst' | 'checklist';
interface Item { id: string; kind: SavedKind; name: string; project_id: string | null; latest_version: number; updated_at: string }
interface Full extends Item { data: Record<string, unknown>; versions: { version: number; note: string; created_at: string; size: number }[] }

const fmtDate = (s: string) => new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/**
 * Save the page's current model to the active project (each save adds a version) and reopen any
 * saved model or earlier version. Opening via a link with ?saved=<id> loads that model directly.
 */
export function SaveLoad<T extends object>({ kind, label, getData, onLoad }: { kind: SavedKind; label: string; getData: () => T; onLoad: (data: T) => void }) {
  const toast = useToast();
  const { active, projects } = useProjects();
  const [params, setParams] = useSearchParams();
  const [linked, setLinked] = useState<{ id: string; name: string; version: number; project_id: string | null } | null>(null);
  const [mode, setMode] = useState<null | 'save' | 'open'>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [asNew, setAsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [expanded, setExpanded] = useState<Full | null>(null);
  const [diff, setDiff] = useState<{ itemId: string; version: number; changes: Change[] } | null>(null);
  const showDiff = async (itemId: string, version: number) => {
    if (diff?.itemId === itemId && diff.version === version) { setDiff(null); return; }
    try {
      const [a, b] = await Promise.all([api.get<{ data: unknown }>(`/api/saved/${itemId}/versions/${version - 1}`), api.get<{ data: unknown }>(`/api/saved/${itemId}/versions/${version}`)]);
      setDiff({ itemId, version, changes: diffVersions(a.data, b.data) });
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  const [scope, setScope] = useState<'project' | 'all'>('project');

  // Unsaved changes: compared with what was last opened or saved, so a person is warned before leaving or replacing them.
  const [baseline, setBaseline] = useState<string | null>(null);
  const [capture, setCapture] = useState(false);
  // After opening a model the page may fill in defaults, so the baseline is read from the page once it has re-rendered.
  useEffect(() => { if (capture) { setBaseline(JSON.stringify(getData())); setCapture(false); } });
  const dirty = !!linked && baseline !== null && JSON.stringify(getData()) !== baseline;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const load = async (id: string, version?: number) => {
    if (dirty && !window.confirm(`You have unsaved changes to "${linked?.name}". Open another version and discard them?`)) return;
    try {
      const r = version
        ? await api.get<Full & { version: number }>(`/api/saved/${id}/versions/${version}`)
        : await api.get<Full>(`/api/saved/${id}`);
      if (r.kind !== kind) { toast(`That saved item is a ${r.kind} model, not ${label}.`, 'error'); return; }
      onLoad(r.data as T);
      setCapture(true);
      const v = version ?? r.latest_version;
      setLinked({ id: r.id, name: r.name, version: v, project_id: r.project_id });
      toast(`Opened "${r.name}" (version ${v})`);
      setMode(null);
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const savedParam = params.get('saved');
  useEffect(() => {
    if (savedParam) {
      load(savedParam);
      const next = new URLSearchParams(params);
      next.delete('saved');
      setParams(next, { replace: true });
    }
  }, [savedParam]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (mode !== 'open') return;
    setItems(null);
    setExpanded(null);
    const q = scope === 'project' && active ? `&project_id=${active.id}` : '';
    api.get<{ items: Item[] }>(`/api/saved?kind=${kind}${q}`).then((r) => setItems(r.items)).catch((e) => toast((e as Error).message, 'error'));
  }, [mode, scope, active, kind, toast]);

  const save = async () => {
    setBusy(true);
    try {
      const data = getData();
      if (linked && !asNew) {
        const r = await api.put<Item>(`/api/saved/${linked.id}`, { data, note });
        setLinked({ ...linked, version: r.latest_version });
        toast(`Saved "${linked.name}" as version ${r.latest_version}`);
      } else {
        const r = await api.post<Item>('/api/saved', { kind, name: name.trim(), project_id: active?.id ?? null, data, note });
        setLinked({ id: r.id, name: r.name, version: 1, project_id: r.project_id });
        toast(`Saved "${r.name}"${active ? ` to ${active.name}` : ''}`);
      }
      setBaseline(JSON.stringify(data));
      setMode(null);
      setNote('');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const projectName = (id: string | null) => (id ? projects.find((p) => p.id === id)?.name ?? 'Project' : 'No project');

  return (
    <>
      {linked && <Badge tone="info"><History size={12} />{linked.name} · v{linked.version}</Badge>}
      {dirty && <Badge tone="warn">Unsaved changes</Badge>}
      <button className="btn" onClick={() => { setMode('open'); setScope(active ? 'project' : 'all'); }}><FolderOpen size={15} />Open</button>
      <button className="btn" onClick={() => { setAsNew(!linked); setName(linked?.name ?? `${label} ${new Date().toLocaleDateString()}`); setMode('save'); }}><Save size={15} />Save</button>

      <Modal open={mode === 'save'} onClose={() => setMode(null)} title={`Save ${label}`}
        footer={<><button className="btn" onClick={() => setMode(null)}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy || ((asNew || !linked) && !name.trim())}>{busy ? 'Saving…' : linked && !asNew ? `Save version ${linked.version + 1}` : 'Save'}</button></>}>
        <div className="stack">
          {linked && (
            <div className="row">
              <label className="row" style={{ fontSize: 13 }}><input type="radio" checked={!asNew} onChange={() => setAsNew(false)} />New version of "{linked.name}"</label>
              <label className="row" style={{ fontSize: 13 }}><input type="radio" checked={asNew} onChange={() => setAsNew(true)} />Save as a new model</label>
            </div>
          )}
          {(asNew || !linked) && (
            <Field label="Name"><input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          )}
          <Field label="Version note (optional)" hint="e.g. 'Raised WACC after board review'"><input className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></Field>
          {(asNew || !linked) && (
            <Callout tone={active ? 'info' : 'warn'}>
              {active ? <>Saves to project <b>{active.name}</b>.</> : <>No project is selected, so this is saved without a project. <Link to="/projects">Create or choose a project</Link>.</>}
            </Callout>
          )}
        </div>
      </Modal>

      <Modal open={mode === 'open'} onClose={() => setMode(null)} title={`Open a saved ${label}`}>
        <div className="stack">
          {active && (
            <div className="tabs" role="tablist" aria-label="Scope">
              <button type="button" role="tab" className="tab" aria-selected={scope === 'project'} onClick={() => setScope('project')}>{active.name}</button>
              <button type="button" role="tab" className="tab" aria-selected={scope === 'all'} onClick={() => setScope('all')}>All projects</button>
            </div>
          )}
          {!items ? <Skeleton h={80} /> : items.length === 0 ? <p className="muted">Nothing saved yet. Use <b>Save</b> to store the current {label}.</p> : (
            <div className="list">
              {items.map((it) => (
                <div key={it.id} className="list-item" style={{ display: 'block' }}>
                  <div className="row between">
                    <div>
                      <b>{it.name}</b> <span className="faint" style={{ fontSize: 12 }}>· v{it.latest_version} · {projectName(it.project_id)} · {fmtDate(it.updated_at)}</span>
                    </div>
                    <div className="row">
                      <button className="btn sm ghost" onClick={async () => {
                          if (expanded?.id === it.id) { setExpanded(null); return; }
                          try { setExpanded(await api.get<Full>(`/api/saved/${it.id}`)); } catch (e) { toast((e as Error).message, 'error'); }
                        }}>
                        <History size={14} />Versions
                      </button>
                      <button className="btn sm primary" onClick={() => load(it.id)}>Open latest</button>
                    </div>
                  </div>
                  {expanded?.id === it.id && (
                    <ul className="timeline" style={{ marginTop: 8 }}>
                      {expanded.versions.map((v) => (
                        <li key={v.version}><div className="row between">
                          <span>v{v.version} · {fmtDate(v.created_at)}{v.note && <span className="faint"> — {v.note}</span>}</span>
                          <span className="row" style={{ gap: 6 }}>
                            {v.version > 1 && <button className="btn sm ghost" onClick={() => showDiff(it.id, v.version)}>What changed</button>}
                            <button className="btn sm" onClick={() => load(it.id, v.version)}>Restore</button>
                          </span>
                        </div>
                        {diff?.itemId === it.id && diff.version === v.version && (
                          diff.changes.length === 0 ? <p className="faint" style={{ fontSize: 12 }}>Nothing differs from v{v.version - 1}.</p> : (
                            <ul className="summary-list" style={{ fontSize: 12 }} aria-label={`Changes in version ${v.version}`}>
                              {diff.changes.slice(0, 30).map((c) => <li key={c.path}><code>{c.path}</code>: {c.kind === 'added' ? <>added <b>{c.after}</b></> : c.kind === 'removed' ? <>removed (was {c.before})</> : <>{c.before} to <b>{c.after}</b></>}</li>)}
                              {diff.changes.length > 30 && <li className="faint">…and {diff.changes.length - 30} more</li>}
                            </ul>
                          )
                        )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
          <p className="faint" style={{ fontSize: 12 }}>Opening replaces what is on screen. Save first if you want to keep it.</p>
        </div>
      </Modal>
    </>
  );
}
