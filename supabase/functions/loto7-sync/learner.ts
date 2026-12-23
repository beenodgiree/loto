// The cloud learner: studies every past draw in order, corrects itself after each one, and names
// seven numbers for the next draw. Same method as the 708-draw test shown in the app
// (assets/data/history-test.json), which did not beat random picks. It is an experiment that keeps
// being measured, never a promise.

const N = 37;
const WINDOWS = [5, 10, 20, 50, 100, 1e6]; // how often drawn lately
const LAGS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 26, 52]; // drawn exactly this many draws ago
const CLUES = WINDOWS.length + 1 + LAGS.length + 5;

/** The seven numbers for the draw after `draws` (main numbers of draw 1, 2, 3, … in order). */
export function learnerLine(draws: number[][]): number[] {
  const T = draws.length;
  const X = draws.map((d) => { const v = new Float64Array(N); for (const n of d) v[n - 1] = 1; return v; });
  const counts = [new Float64Array(N)];
  for (const v of X) counts.push(counts[counts.length - 1].map((c, i) => c + v[i]));
  const shared = (a: number, b: number) => { let s = 0; for (const n of draws[a]) s += X[b][n - 1]; return s; };

  const absent = new Float64Array(N);
  const together = new Float64Array(N * N); // drawn in the same draw
  const followed = new Float64Array(N * N); // drawn in the draw after
  const weights = new Float64Array(CLUES);
  const energy = new Float64Array(CLUES).fill(1);
  let previous = new Float64Array(0); // overlap of draw t-2 with every earlier draw

  for (let t = 0; ; t++) {
    const clues: Float64Array[] = [];
    for (const w of WINDOWS) clues.push(counts[t].map((c, i) => c - counts[Math.max(0, t - w)][i]));
    clues.push(absent.map((a) => Math.min(a, 30)));
    for (const k of LAGS) clues.push(t >= k ? X[t - k] : new Float64Array(N));
    const near = new Float64Array(N), partners = new Float64Array(N), after = new Float64Array(N);
    const similar = new Float64Array(N), similarPair = new Float64Array(N);
    let overlap = new Float64Array(0);
    if (t) {
      const last = X[t - 1];
      for (let i = 0; i < N; i++) {
        near[i] = (i ? last[i - 1] : 0) + (i < N - 1 ? last[i + 1] : 0);
        for (const n of draws[t - 1]) {
          if (!last[i]) partners[i] += together[(n - 1) * N + i];
          after[i] += followed[(n - 1) * N + i];
        }
      }
      overlap = new Float64Array(t - 1);
      for (let j = 0; j < t - 1; j++) {
        overlap[j] = shared(t - 1, j);
        const one = Math.exp(overlap[j]);
        for (const n of draws[j + 1]) similar[n - 1] += one;
        if (j) {
          const two = Math.exp(0.8 * (overlap[j] + previous[j - 1]));
          for (const n of draws[j + 1]) similarPair[n - 1] += two;
        }
      }
    }
    clues.push(near, partners, after, similar, similarPair);

    // Put every clue on the same scale, then add them up with the weights learned so far.
    const scaled = clues.map((c) => {
      const mean = c.reduce((a, b) => a + b, 0) / N;
      const sd = Math.sqrt(c.reduce((a, b) => a + (b - mean) ** 2, 0) / N);
      return c.map((v) => (v - mean) / (sd > 1e-9 ? sd : 1));
    });
    const score = new Float64Array(N);
    scaled.forEach((c, k) => { for (let i = 0; i < N; i++) score[i] += c[i] * weights[k]; });

    if (t === T) {
      return Array.from(score, (s, i) => [s, i + 1]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 7).map((x) => x[1]).sort((a, b) => a - b);
    }

    // See the result and correct the weights.
    const top = Math.max(...score);
    const e = score.map((s) => Math.exp(s - top));
    const total = e.reduce((a, b) => a + b, 0);
    scaled.forEach((c, k) => {
      let g = -0.002 * weights[k];
      for (let i = 0; i < N; i++) g += c[i] * (X[t][i] / 7 - e[i] / total);
      energy[k] += g * g;
      weights[k] += 0.12 * g / Math.sqrt(energy[k]);
    });
    if (t) for (const a of draws[t - 1]) for (const b of draws[t]) followed[(a - 1) * N + b - 1]++;
    for (const a of draws[t]) for (const b of draws[t]) together[(a - 1) * N + b - 1]++;
    for (let i = 0; i < N; i++) absent[i] = X[t][i] ? 0 : absent[i] + 1;
    previous = overlap;
  }
}

/** Seven numbers at random, locked beside the learner so both are measured on the same draws. */
export function randomLine(): number[] {
  const pool = Array.from({ length: N }, (_, i) => i + 1);
  const out: number[] = [];
  while (out.length < 7) {
    const r = crypto.getRandomValues(new Uint32Array(1))[0];
    if (r < Math.floor(2 ** 32 / pool.length) * pool.length) out.push(pool.splice(r % pool.length, 1)[0]);
  }
  return out.sort((a, b) => a - b);
}
