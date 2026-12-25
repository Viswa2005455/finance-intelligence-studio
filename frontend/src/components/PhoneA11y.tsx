import { Mic, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Callout, Card, Field } from './ui';
import { INSTALL_NOTE, INSTALL_STEPS, a11yReport, speechChunks } from '../lib/phoneA11y';
import { localToday } from '../lib/localDate';

type Install = Event & { prompt: () => Promise<void> };

/** How to put the app on a phone's home screen, with a one-tap install where the browser offers it. */
export function InstallHelp() {
  const [ev, setEv] = useState<Install | null>(null);
  useEffect(() => { const h = (e: Event) => { e.preventDefault(); setEv(e as Install); }; window.addEventListener('beforeinstallprompt', h); return () => window.removeEventListener('beforeinstallprompt', h); }, []);
  return (
    <Card title="Put it on your phone's home screen" subtitle="So it opens like an app.">
      {INSTALL_STEPS.map((d) => <div key={d.device}><strong>{d.device}</strong><ol>{d.steps.map((s) => <li key={s}>{s}</li>)}</ol></div>)}
      {ev && <button className="btn" onClick={() => void ev.prompt()}>Install now</button>}
      <Callout tone="info">{INSTALL_NOTE}</Callout>
    </Card>
  );
}

/** Reads the given text aloud with the phone's own voice. Nothing is sent anywhere. */
export function ReadAloud({ text, label = 'Read this aloud' }: { text: string; label?: string }) {
  const [on, setOn] = useState(false);
  const supported = typeof speechSynthesis !== 'undefined';
  const stop = () => { if (supported) speechSynthesis.cancel(); setOn(false); };
  useEffect(() => () => { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }, []);
  if (!supported) return null;
  const start = () => { speechSynthesis.cancel(); const chunks = speechChunks(text); chunks.forEach((c, i) => { const u = new SpeechSynthesisUtterance(c); if (i === chunks.length - 1) u.onend = () => setOn(false); speechSynthesis.speak(u); }); setOn(true); };
  return <button className="btn sm" aria-pressed={on} onClick={on ? stop : start}>{on ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />} {on ? 'Stop reading' : label}</button>;
}

type Rec = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
/** A microphone button that turns speech into text for a note. Only shown where the browser supports it. */
export function VoiceNote({ onText }: { onText: (t: string) => void }) {
  const Ctor = typeof window !== 'undefined' ? ((window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition) : undefined;
  const [on, setOn] = useState(false); const r = useRef<Rec | null>(null);
  if (!Ctor) return null;
  const toggle = () => {
    if (on) { r.current?.stop(); return; }
    const rec = new Ctor(); rec.lang = document.documentElement.lang || 'en-IN'; rec.interimResults = false;
    rec.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(' ').trim(); if (t) onText(t); };
    rec.onend = () => setOn(false); r.current = rec; rec.start(); setOn(true);
  };
  return <button className="btn sm" aria-pressed={on} aria-label={on ? 'Stop voice input' : 'Speak your note'} onClick={toggle}><Mic size={14} aria-hidden="true" /> {on ? 'Listening' : 'Speak'}</button>;
}

/** Write an accessibility problem down as text to copy. Nothing is sent from here. */
export function ReportA11y() {
  const [f, setF] = useState({ page: '', what: '', tool: '', device: '' });
  const [msg, setMsg] = useState<string | null>(null);
  const text = a11yReport(f, localToday());
  const copy = async () => { try { await navigator.clipboard.writeText(text); setMsg('Copied. Send it to whoever looks after your copy of the app.'); } catch { setMsg('Could not copy. Select the text and copy it.'); } };
  return (
    <Card title="Report an accessibility problem" subtitle="Describe what went wrong. This makes a text you can copy. Nothing is sent from the app.">
      <Field label="Page"><input className="input" aria-label="Page with the problem" value={f.page} onChange={(e) => setF({ ...f, page: e.target.value })} placeholder="For example Bills" /></Field>
      <Field label="What happened"><textarea className="input" rows={3} aria-label="What happened" value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} /></Field>
      <Field label="Screen reader or other tool (optional)"><input className="input" aria-label="Assistive tool" value={f.tool} onChange={(e) => setF({ ...f, tool: e.target.value })} /></Field>
      <Field label="Phone or computer and browser (optional)"><input className="input" aria-label="Device and browser" value={f.device} onChange={(e) => setF({ ...f, device: e.target.value })} /></Field>
      <textarea className="input" readOnly rows={6} aria-label="Report text" value={text} style={{ width: '100%' }} />
      <button className="btn" onClick={copy}>Copy report</button>
      {msg && <p role="status">{msg}</p>}
    </Card>
  );
}
