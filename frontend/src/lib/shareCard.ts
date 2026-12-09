/** Turns a plain-English reading into a 1200 x 630 picture (the size social sites show best) and downloads it.
 * Drawn on a canvas with the browser's own fonts, so it needs no extra library. */
import type { Reading } from './readings';

const LEVEL_COLOUR: Record<string, string> = { good: '#16A34A', strong: '#16A34A', info: '#2342C9', watch: '#D97706', concern: '#DC2626' };

/** Breaks text into lines that fit `width` pixels in the current font. */
export function wrap(ctx: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export function drawReadingCard(reading: Reading, title: string, levelLabel: string, firm?: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 630;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const g = ctx.createLinearGradient(0, 0, 1200, 630);
  g.addColorStop(0, '#0B1B4D'); g.addColorStop(1, '#2342C9');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(48, 48, 1104, 534);
  ctx.fillStyle = LEVEL_COLOUR[reading.level] ?? '#2342C9'; ctx.fillRect(48, 48, 10, 534);

  ctx.fillStyle = '#3B4873'; ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText(title.toUpperCase(), 88, 104);
  ctx.fillStyle = LEVEL_COLOUR[reading.level] ?? '#2342C9'; ctx.font = '700 24px system-ui, sans-serif';
  ctx.textAlign = 'right'; ctx.fillText(levelLabel, 1112, 104); ctx.textAlign = 'left';

  ctx.fillStyle = '#0B1B4D'; ctx.font = '700 38px system-ui, sans-serif';
  let y = 164;
  for (const l of wrap(ctx, reading.headline, 1020).slice(0, 3)) { ctx.fillText(l, 88, y); y += 48; }
  ctx.fillStyle = '#1F2A4D'; ctx.font = '400 26px system-ui, sans-serif';
  y += 8;
  for (const p of reading.points.slice(0, 3)) {
    const lines = wrap(ctx, p, 990).slice(0, 2);
    lines.forEach((l, i) => { if (y < 520) { ctx.fillText(i === 0 ? `•  ${l}` : `   ${l}`, 88, y); y += 36; } });
    y += 6;
  }
  ctx.fillStyle = '#3B4873'; ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(firm ? `${firm} · made with Finlight` : 'Made with Finlight', 88, 556);
  return c;
}

export function downloadReadingCard(reading: Reading, title: string, levelLabel: string, firm?: string) {
  const c = drawReadingCard(reading, title, levelLabel, firm);
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: 'finlight-insight.png' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

/** The reading as plain text, ready to paste into an email, WhatsApp or a report for a client. */
export function readingAsText(reading: Reading, title: string, levelLabel: string, firm?: string): string {
  const lines = [`${title} (${levelLabel})`, '', reading.headline, '', ...reading.points.map((p) => `- ${p}`)];
  if (reading.caution) lines.push('', `Watch out: ${reading.caution}`);
  lines.push('', firm ? `${firm}, prepared with Finlight` : 'Prepared with Finlight');
  return lines.join('\n');
}

/** Opens the phone's or computer's own share sheet with the picture, or downloads it where sharing is not supported. */
export function shareReadingCard(reading: Reading, title: string, levelLabel: string, firm?: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const c = drawReadingCard(reading, title, levelLabel, firm);
  return new Promise((resolve) => {
    c.toBlob(async (blob) => {
      if (!blob) return resolve('cancelled');
      const file = new File([blob], 'finlight-insight.png', { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        try { await nav.share({ files: [file], title, text: reading.headline }); return resolve('shared'); }
        catch { return resolve('cancelled'); }
      }
      downloadReadingCard(reading, title, levelLabel, firm);
      resolve('downloaded');
    }, 'image/png');
  });
}
