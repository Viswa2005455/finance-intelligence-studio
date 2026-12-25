// Dates as the person's own clock shows them. toISOString() gives the UTC date,
// which in India is still yesterday until 5:30 in the morning.
const two = (n: number) => String(n).padStart(2, '0');

export const localMonth = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}`;
export const localToday = (d = new Date()) => `${localMonth(d)}-${two(d.getDate())}`;
export const localStamp = (d = new Date()) => `${localToday(d)}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
