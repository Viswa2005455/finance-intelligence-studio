/** In a pasted line whose fields are set apart by ", ", a tab or a semicolon, a comma inside a number is a thousands separator
 * ("1,200" or "1,00,000"), not a new field. Lines typed with bare commas ("a,1,200") are ambiguous and left as they are. */
export function joinThousands(line: string): string {
  if (!/,\s|[;\t]/.test(line)) return line;
  return line.replace(/(?<![\d.,])[1-9]\d{0,2}(?:,\d{2})*,\d{3}(?!\d)/g, (n) => n.replace(/,/g, ''));
}
