import { Languages } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { resolveLang } from '../lib/i18n';
import { canTranslateOnDevice, onDeviceStatus, prepareTranslator, translatePage } from '../lib/pageTranslate';
import { useSettings } from '../lib/settings';

/** Translates the detailed text of every page when a language other than English is chosen, on this device. When the
 * browser first has to download the language, it asks once with a small bar (a download needs a click). */
export function PageTranslator() {
  const { settings, update } = useSettings();
  const lang = resolveLang(settings.language);
  const want = lang.code !== 'en' && settings.translateAll && canTranslateOnDevice();
  const [ask, setAsk] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const stop = useRef<(() => void) | null>(null);

  const start = async (code: string) => {
    const t = await prepareTranslator(code, (p) => setProgress(p));
    setProgress(null);
    if (!t) return false;
    stop.current?.();
    stop.current = translatePage(document.body, t);
    document.documentElement.dataset.translated = code;
    document.documentElement.lang = code;
    return true;
  };

  useEffect(() => {
    let live = true;
    setAsk(false);
    if (want) {
      void onDeviceStatus(lang.code).then((s) => {
        if (!live) return;
        if (s === 'available') void start(lang.code);
        else if (s === 'downloadable' || s === 'downloading') setAsk(true);
      });
    }
    return () => {
      live = false;
      stop.current?.();
      stop.current = null;
      delete document.documentElement.dataset.translated;
      if (lang.code !== 'en') document.documentElement.lang = 'en';
    };
  }, [want, lang.code]);

  if (!ask) return null;
  return (
    <div className="translate-bar" role="region" aria-label="Translate">
      <Languages size={16} aria-hidden="true" />
      <span className="grow">{progress !== null ? `Downloading ${lang.name} to this device… ${Math.round(progress * 100)}%` : `Translate all the detailed text into ${lang.name}? Your browser downloads the language once and translates on this device.`}</span>
      {progress === null && <>
        <button type="button" className="btn primary sm" onClick={() => { void start(lang.code).then((ok) => ok && setAsk(false)); }}>Translate</button>
        <button type="button" className="btn ghost sm" onClick={() => update({ translateAll: false })}>Not now</button>
      </>}
    </div>
  );
}
