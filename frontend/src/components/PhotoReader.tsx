import { Camera } from 'lucide-react';
import { useId, useState } from 'react';

/** "Read a photo": pick or take a picture of a statement, bill or table and get its text, read on this device.
 * The first use loads the reading engine (about 7 MB) from this website; later uses are quicker. */
export function PhotoReader({ onText, label = 'Read a photo' }: { onText: (text: string) => void; label?: string }) {
  const id = useId();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState('');
  const read = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setBusy(0);
    try {
      const { readImageText } = await import('../lib/ocr');
      const text = await readImageText(file, (p) => setBusy(p));
      if (!text.trim()) setError('No text could be read. Try a sharper, well-lit photo taken straight on.');
      else onText(text);
    } catch {
      setError('The photo could not be read here. Try again, or type or paste the figures instead.');
    } finally {
      setBusy(null);
    }
  };
  return (
    <span className="photo-reader">
      <label htmlFor={id} className={`btn sm${busy !== null ? ' disabled' : ''}`} aria-disabled={busy !== null}>
        <Camera size={14} />{busy !== null ? `Reading… ${Math.round(busy * 100)}%` : label}
      </label>
      <input id={id} type="file" accept="image/*" className="sr-only" disabled={busy !== null}
        onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      {error && <span className="faint" role="alert" style={{ fontSize: 12.5 }}>{error}</span>}
      {busy !== null && <span className="sr-only" role="status">Reading the photo on this device</span>}
    </span>
  );
}
