/** Reads text from a photo or scan, entirely in this browser. The reading engine (Tesseract, about 4 MB) and its
 * English model (about 3 MB) are served by this website from /ocr and load only the first time a photo is read;
 * nothing is sent to any other server. */
export async function readImageText(image: Blob, onProgress?: (share: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr',
    langPath: '/ocr',
    workerBlobURL: false,
    gzip: true,
    logger: (m: { status: string; progress: number }) => { if (m.status === 'recognizing text') onProgress?.(m.progress); },
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

const DATE_AT_START = /^(\d{4}-\d{2}-\d{2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\s+(.*)$/;
const AMOUNT_AT_END = /\s+(\(?-?[\d,]*\d(?:\.\d{1,2})?\)?)\s*(dr|cr)?\.?$/i;

/** Turns the lines of a photographed bank statement into "date, description, amount" rows that the statement and
 * paste tools understand. Lines without a date at the start and an amount at the end are left out. When a line ends
 * in two numbers (amount and running balance), the first is taken as the amount. An amount is counted as money out
 * unless the line says Cr or credit, as most lines on a statement are spending. The rows go into an editable box, so they can be checked before use. */
export function ocrLinesToRows(text: string): string {
  const rows: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[|]/g, ' ').replace(/\s+/g, ' ').trim();
    const d = DATE_AT_START.exec(line);
    if (!d) continue;
    let rest = d[2];
    const nums: { v: number; tag: string }[] = [];
    for (let m = AMOUNT_AT_END.exec(rest); m && nums.length < 3; m = AMOUNT_AT_END.exec(rest)) {
      const t = m[1];
      const neg = t.startsWith('-') || (t.startsWith('(') && t.endsWith(')'));
      nums.unshift({ v: (neg ? -1 : 1) * Number(t.replace(/[(),-]/g, '')), tag: (m[2] ?? '').toLowerCase() });
      rest = rest.slice(0, m.index);
    }
    const desc = rest.replace(/,/g, ' ').trim();
    if (!nums.length || !desc || !nums.every((n) => Number.isFinite(n.v))) continue;
    const first = nums[0];
    let amount = first.v;
    const credit = first.tag === 'cr' || /\bcr\b|credit/i.test(line);
    if (first.tag === 'dr') amount = -Math.abs(amount);
    else if (amount > 0 && !credit) amount = -amount;
    rows.push(`${d[1]}, ${desc}, ${amount}`);
  }
  return rows.join('\n');
}
