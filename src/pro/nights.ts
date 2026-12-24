const DAY = 86_400_000;
const JST = 9 * 3_600_000;

/**
 * The next draw nights at 21:45 Japan time, when the result is normally in the app.
 * LOTO 7 is drawn on Fridays, except from 31 December to 3 January.
 */
export function drawNights(from: Date, count: number): Date[] {
  const out: Date[] = [];
  const japan = new Date(from.getTime() + JST);
  let day = Date.UTC(japan.getUTCFullYear(), japan.getUTCMonth(), japan.getUTCDate());
  for (; out.length < count; day += DAY) {
    const d = new Date(day);
    if (d.getUTCDay() !== 5) continue;
    const m = d.getUTCMonth() + 1, n = d.getUTCDate();
    if ((m === 12 && n === 31) || (m === 1 && n <= 3)) continue;
    const at = new Date(day + 21.75 * 3_600_000 - JST);
    if (at > from) out.push(at);
  }
  return out;
}
