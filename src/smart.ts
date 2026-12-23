import smart from '../assets/data/smart-lines.json';

/** Smart Lines: how to spread and choose lines. Nothing here predicts a draw. */
export const LINE_PRICE = 300; // yen
export const LINE_COUNTS = [5, 10, 20, 50] as const;
export type LineCount = (typeof LINE_COUNTS)[number];
/** Change in the number of winners when this number is drawn (log scale, index 0 = number 1). */
export const POPULARITY: number[] = smart.popularity;
export const LEARNED = smart.learnedFrom;
export const TESTED = smart.testedOn;
/** [4-match, 5-match] extra paid per win on later draws, measured with this same method. */
export const PAID_MORE = smart.paidMore as unknown as Record<LineCount, [number, number]>;
/** Carryover known when this version was built; the server's value replaces it. */
export const BUNDLED_POOL = smart.pool;
type Design = { exact: number; lines: number[][] };
const DESIGNS = smart.designs as unknown as Record<LineCount, Design[]>;

const ALL_LINES = 10_295_472; // 37 choose 7
const FOUR_PLUS = 151_446 / ALL_LINES;

/** Chance that at least one of n independently random lines matches 4 or more. */
export const randomChance = (n: number) => 1 - (1 - FOUR_PLUS) ** n;

const gaussian = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

/**
 * Take a line pattern whose 4+ chance was counted over every possible draw, then rename its
 * numbers. Renaming cannot change that chance. Numbers the pattern uses most get the least
 * popular balls; a little randomness gives each person different lines, so app users don't
 * end up sharing prizes with each other.
 */
export function makeLines(count: LineCount): { lines: number[][]; chance: number } {
  const design = DESIGNS[count][Math.floor(Math.random() * DESIGNS[count].length)];
  const uses = Array(38).fill(0);
  for (const line of design.lines) for (const n of line) uses[n]++;
  const numbers = Array.from({ length: 37 }, (_, i) => i + 1);
  const by = (score: (n: number) => number) => numbers.map((n) => [score(n), n]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const from = by((n) => -uses[n] + Math.random() * 0.5);
  const to = by((n) => POPULARITY[n - 1] + 0.01 * gaussian());
  const rename = new Map(from.map((n, i) => [n, to[i]]));
  return { lines: design.lines.map((l) => l.map((n) => rename.get(n)!).sort((a, b) => a - b)), chance: design.exact };
}

/** Share of ticket sales behind the jackpot (from draw 708: carryover ÷ sales) and behind prizes 2–6. */
const JACKPOT_SHARE = 0.23277;
const OTHER_SHARE = 0.45 - JACKPOT_SHARE;

/** Average paid back per yen spent, for a given carryover. Sales grow with the carryover (fitted to draws 613–705). */
export function averageReturn(carryover: number): number {
  const sales = 1.825e9 + 0.481 * carryover;
  const winners = sales / LINE_PRICE / ALL_LINES;
  const pool = JACKPOT_SHARE * sales + carryover;
  const cap = carryover > 0 ? 1e9 : 6e8; // most one winner can receive
  let jackpot = 0;
  let p = Math.exp(-winners);
  for (let others = 0; others < 40; others++) {
    jackpot += p * Math.min(pool / (others + 1), cap);
    p *= winners / (others + 1);
  }
  return OTHER_SHARE + jackpot / ALL_LINES / LINE_PRICE;
}
