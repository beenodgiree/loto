// LOTO 7 data sync for the Loto Intelligence app.
//
// Called by the database every 30 minutes on draw days and every 6 hours otherwise
// (pg_cron, see migration loto7_sync). Never called by the app. Each run:
//   1. loads the app's data file (Storage: loto-public/loto7/snapshot.json); the first run copies it
//      from the app's GitHub repository
//   2. takes the GitHub copy instead when it is newer and passes every integrity rule
//      (this is how new locked forecasts from the research system reach the app)
//   3. looks for the next draw's official result on two public sources, the same ones the
//      research system uses, and adds it only when both agree exactly
//   4. locks two lines for the next draw before its cutoff: the cloud learner's (learner.ts) and a
//      random one to compare it with. They are kept exactly as locked and scored in step 3.
//   5. writes the data file (only if something changed) and a small status file
//
// Integrity rules (also enforced by the app): past results are never changed, locked
// forecasts are never edited, nothing is invented. A line is only locked before the cutoff and
// only scored when it was locked in time.
//
// Who may call it: only a caller with the sync secret. The database made the secret itself
// (Supabase Vault); only its SHA-256 hash is in loto7_config. verify_jwt = false because the
// database has no user token to send.

import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { learnerLine, randomLine } from "./learner.ts";

const BUCKET = "loto-public";
const SNAPSHOT = "loto7/snapshot.json";
const STATUS = "loto7/status.json";
const GITHUB_SNAPSHOT = "https://raw.githubusercontent.com/beenodgiree/loto/main/assets/data/snapshot.json";
const HISTORY_URL = "https://www.takarakuji-loto7.jp/LotoNumber/History";
const DETAIL_URL = (n: number) => `https://kujidata.jp/loto7/draw/${n}`;
const UA = "LotoIntelligenceApp/1.0 (public draw records only)";
const MAX_NEW_DRAWS = 3;

type Draw = [number, string, number[], number[]];
type Prediction = { name: string; nameJa?: string; line: number[]; registered: string; lockedBeforeCutoff: boolean };
type CloudScore = { draw: number; scores: { name: string; nameJa?: string; line: number[]; matches: number }[] };
type Snapshot = {
  schema: 1;
  game: "loto7";
  publishedAt: string;
  draws: Draw[];
  latestPrizes: (number | null)[] | null;
  next: { draw: number; cutoff: string | null; predictions: Prediction[] };
  latestScores: unknown[];
  reverse: { draws: [number, number, number[], number[]][]; upcoming: { draw: number; through: number; order: number[] } | null; [k: string]: unknown };
  pool?: { draw: number; carryover: number } | null;
  cloudScores?: CloudScore[];
  cloudResults?: { draw: number; checkedAt: string; sources: string[] }[];
  [k: string]: unknown;
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------- integrity rules (same as the app's src/data/store.tsx) ----------

const valid = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 37;

export function checkSnapshot(s: Snapshot): string | null {
  if (s?.schema !== 1 || s.game !== "loto7" || !Array.isArray(s.draws) || !s.draws.length) return "format";
  for (let i = 0; i < s.draws.length; i++) {
    const [n, , mains, bonus] = s.draws[i];
    const all = [...mains, ...bonus];
    if (n !== i + 1 || mains.length !== 7 || bonus.length !== 2 || new Set(all).size !== 9 || !all.every(valid)) return `draw ${n}`;
  }
  if (s.next.draw !== s.draws[s.draws.length - 1][0] + 1) return "next draw";
  for (const p of s.next.predictions) if (p.line.length !== 7 || new Set(p.line).size !== 7 || !p.line.every(valid)) return `line ${p.name}`;
  return null;
}

export function acceptable(current: Snapshot, incoming: Snapshot): string | null {
  const problem = checkSnapshot(incoming);
  if (problem) return problem;
  if (incoming.draws.length < current.draws.length) return "older";
  for (let i = 0; i < current.draws.length; i++) {
    const a = current.draws[i], b = incoming.draws[i];
    if (a[1] !== b[1] || a[2].join() !== b[2].join() || a[3].join() !== b[3].join()) return `changed draw ${a[0]}`;
  }
  if (incoming.next.draw === current.next.draw) {
    for (const old of current.next.predictions) {
      const now = incoming.next.predictions.find((p) => p.name === old.name);
      if (!now || now.line.join() !== old.line.join() || now.registered !== old.registered) return `changed lock ${old.name}`;
    }
  }
  return null;
}

// ---------- the two public sources (ported from the research system's feeds.py) ----------

const decode = (s: string) =>
  s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).trim();

function tableRows(html: string): string[][] {
  const rows: string[][] = [];
  for (const tr of html.match(/<tr\b[\s\S]*?<\/tr>/gi) ?? []) {
    rows.push([...tr.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((m) => decode(m[1])));
  }
  return rows;
}

function metaDescription(html: string): string {
  const m = html.match(/<meta\s+[^>]*name=["']description["'][^>]*>/i);
  const c = m?.[0].match(/content=["']([^"']*)["']/i);
  return c ? decode(c[1]) : "";
}

function validated(n: number, day: string, numbers: number[]): Draw {
  if (numbers.length !== 9 || new Set(numbers).size !== 9 || !numbers.every(valid)) throw new Error(`Invalid numbers for draw ${n}`);
  return [n, day, numbers.slice(0, 7).sort((a, b) => a - b), numbers.slice(7).sort((a, b) => a - b)];
}

/** First source: the official LOTO 7 history index. */
function recentDraws(html: string): Map<number, Draw> {
  const found = new Map<number, Draw>();
  for (const row of tableRows(html)) {
    const m = row[0]?.match(/^第([0-9]+)回$/);
    if (row.length < 11 || !m || !/^\d{4}-\d{2}-\d{2}$/.test(row[1])) continue;
    const n = Number(m[1]);
    const draw = validated(n, row[1], row.slice(2, 11).map((c) => (/^\(?\s*\d{1,2}\s*\)?$/.test(c) ? Number(c.replace(/\D/g, "")) : NaN)));
    const prev = found.get(n);
    if (prev && JSON.stringify(prev) !== JSON.stringify(draw)) throw new Error(`Conflicting records for draw ${n}`);
    found.set(n, draw);
  }
  if (!found.size) throw new Error("No LOTO 7 draws found on the public index");
  return found;
}

/** Second source: the draw's detail page with numbers and payouts. */
function detailedDraw(html: string, n: number): { draw: Draw; prizes: (number | null)[]; carryover: number | null } {
  const m = metaDescription(html).match(
    /ロト7第([0-9]+)回（([0-9]+)年([0-9]+)月([0-9]+)日(?:（[^）]+）)?抽せん）の当せん番号は([0-9 ]+)、ボーナス数字は([0-9 ]+)です/,
  );
  if (!m || Number(m[1]) !== n) throw new Error(`Draw ${n} is missing from the second public source`);
  const day = `${m[2]}-${m[3].padStart(2, "0")}-${m[4].padStart(2, "0")}`;
  const draw = validated(n, day, `${m[5]} ${m[6]}`.trim().split(/\s+/).map(Number));
  const tiers = new Map<number, number | null>();
  for (const row of tableRows(html)) {
    const tier = row[0]?.match(/^([1-6])等$/);
    if (row.length < 3 || !tier) continue;
    const amountCell = row[1].replace(/\s/g, "");
    const amount = amountCell.match(/^([0-9,]+)円(?:（[^（）]*）|\([^()]*\))?$/);
    if (amountCell === "該当なし") tiers.set(Number(tier[1]), null);
    else if (amount && /^[0-9,]+口$/.test(row[2].replace(/\s/g, ""))) tiers.set(Number(tier[1]), Number(amount[1].replace(/,/g, "")));
    else throw new Error(`Unrecognized published payout for draw ${n}`);
  }
  if (tiers.size !== 6) throw new Error(`Incomplete payout table for draw ${n}`);
  // The page leaves the carryover out when the jackpot was won and nothing rolled over.
  const carryover = carryoverYen(html) ?? (tiers.get(1) ? 0 : null);
  return { draw, prizes: [1, 2, 3, 4, 5, 6].map((i) => tiers.get(i) ?? null), carryover };
}

/** Jackpot money rolled over to the next draw, or null when the page does not state it. Never blocks a result. */
export function carryoverYen(html: string): number | null {
  const m = decode(html).match(/キャリーオーバー\s*[：:]?\s*(?:[0-9,億万]+円\s*[（(]\s*([0-9,]+)円\s*[）)]|(なし|0円))/);
  if (!m) return null;
  return m[2] ? 0 : Number(m[1].replace(/,/g, ""));
}

async function download(url: string): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20_000);
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: ctl.signal });
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    if (!res.url.startsWith("https://")) throw new Error("Redirected away from HTTPS");
    const text = await res.text();
    if (text.length > 2_000_000) throw new Error("Page too large");
    return text.replace(/^\uFEFF/, "");
  } finally {
    clearTimeout(timer);
  }
}

// ---------- live record ----------

export const LEARNER = "Cloud learner";
export const RANDOM = "Random control (cloud)";
const isCloud = (p: { name: string }) => p.name === LEARNER || p.name === RANDOM;

/** Sales close at 18:00 Japan time on the draw day. */
const cutoffOf = (day: string) => `${day}T09:00:00.000Z`;

/** Next draw day: a week later, or two when that falls on 31 December to 3 January (true for draws 1–708). */
export function nextDrawDay(last: string): string {
  const day = new Date(`${last}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 7);
  const md = day.toISOString().slice(5, 10);
  if (md === "12-31" || md <= "01-03") day.setUTCDate(day.getUTCDate() + 7);
  return day.toISOString().slice(0, 10);
}

const scored = (lines: Prediction[], day: string, mains: number[]) =>
  lines.filter((p) => p.lockedBeforeCutoff && !(isCloud(p) && p.registered >= cutoffOf(day)))
    .map((p) => ({ name: p.name, nameJa: p.nameJa ?? p.name, line: p.line, matches: p.line.filter((x) => mains.includes(x)).length }));

/** Lock the cloud's two lines for the next draw, unless they exist already or the cutoff has passed. */
export function lockCloudLines(s: Snapshot, now: string): Snapshot | null {
  const cutoff = s.next.cutoff ?? cutoffOf(nextDrawDay(s.draws[s.draws.length - 1][1]));
  if (s.next.predictions.some(isCloud) || Date.parse(now) >= Date.parse(cutoff)) return null;
  const lock = (name: string, nameJa: string, line: number[]): Prediction => ({ name, nameJa, line, registered: now, lockedBeforeCutoff: true });
  return { ...s, publishedAt: now, next: { ...s.next, cutoff, predictions: [
    ...s.next.predictions,
    lock(LEARNER, "クラウド学習モデル", learnerLine(s.draws.map((d) => d[2]))),
    lock(RANDOM, "ランダム（比較用）", randomLine()),
  ] } };
}

/** The research copy does not know the cloud's locked lines; put them back before comparing or using it. */
export function withCloudLocks(candidate: Snapshot, current: Snapshot): Snapshot {
  if (!candidate?.next || candidate.next.draw !== current.next.draw) return candidate;
  const have = new Set(candidate.next.predictions.map((p) => p.name));
  const ours = current.next.predictions.filter((p) => isCloud(p) && !have.has(p.name));
  return { ...candidate, next: { ...candidate.next, cutoff: candidate.next.cutoff ?? current.next.cutoff, predictions: [...candidate.next.predictions, ...ours] } };
}

/**
 * Scores to keep after looking at another copy of the data. `base` is the copy in use. For draws
 * its research export already covers (not listed in cloudResults) only the cloud's own lines are
 * kept, so nothing is counted twice. A score is used only if it is right for the verified result.
 */
export function mergeScores(base: Snapshot, other: Snapshot): CloudScore[] {
  const cloud = new Set((base.cloudResults ?? []).map((c) => c.draw));
  const kept = new Map<number, CloudScore>();
  // The other copy may still be waiting for a draw this one already has: score its cloud lines now.
  const waiting = base.draws[other.next.draw - 1];
  const late = waiting ? [{ draw: waiting[0], scores: scored(other.next.predictions.filter(isCloud), waiting[1], waiting[2]) }] : [];
  for (const entry of [...late, ...(other.cloudScores ?? []), ...(base.cloudScores ?? [])]) {
    const c = cloud.has(entry.draw) ? entry : { ...entry, scores: entry.scores.filter(isCloud) };
    const mains = base.draws[c.draw - 1]?.[2];
    if (!mains || !c.scores.length || (kept.get(c.draw)?.scores.length ?? 0) > c.scores.length) continue;
    if (c.scores.every((x) => x.line.length === 7 && x.matches === x.line.filter((n) => mains.includes(n)).length)) kept.set(c.draw, c);
  }
  return [...kept.values()].sort((a, b) => a.draw - b.draw);
}

// ---------- adding a verified draw ----------

function addVerifiedDraw(s: Snapshot, draw: Draw, prizes: (number | null)[], carryover: number | null, now: string): Snapshot {
  const [n, day, mains, bonus] = draw;
  const next = structuredClone(s);
  next.draws.push(draw);
  next.latestPrizes = prizes;
  if (s.next.draw === n) {
    const counted = scored(s.next.predictions, day, mains);
    next.latestScores = counted.map((p) => ({
      name: p.name, nameJa: p.nameJa ?? p.name, group: "Locked forecast", status: "Scored", line: p.line,
      matches: p.line.filter((x) => mains.includes(x)).length,
      correct: p.line.filter((x) => mains.includes(x)),
      bonus: p.line.filter((x) => bonus.includes(x)),
    }));
    // latestScores is replaced at the next draw; keep every scored draw for the live record.
    if (counted.length) next.cloudScores = [...(s.cloudScores ?? []).filter((c) => c.draw !== n), { draw: n, scores: counted }];
  } else {
    next.latestScores = [];
  }
  const up = s.reverse.upcoming;
  if (up && up.draw === n && !s.reverse.draws.some((r) => r[0] === n)) next.reverse.draws.push([n, up.through, up.order, []]);
  next.reverse.upcoming = null;
  next.next = { draw: n + 1, cutoff: null, predictions: [] };
  next.pool = carryover === null ? null : { draw: n + 1, carryover };
  next.cloudResults = [...(s.cloudResults ?? []), { draw: n, checkedAt: now, sources: [HISTORY_URL, DETAIL_URL(n)] }];
  next.publishedAt = now;
  return next;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });
  const log: string[] = [];
  try {
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return json(500, { error: "Server configuration error." });
    const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

    const secret = req.headers.get("x-loto7-secret") ?? "";
    const { data: cfg, error: cfgErr } = await admin.from("loto7_config").select("secret_hash").eq("id", true).maybeSingle();
    if (cfgErr) return json(500, { error: "Server error." });
    if (!secret || !cfg?.secret_hash || !sameText(await sha256Hex(secret), cfg.secret_hash)) return json(401, { error: "Not allowed." });

    const now = new Date().toISOString();
    const storage = admin.storage.from(BUCKET);
    let changed = false;

    // 1. current data file
    let current: Snapshot | null = null;
    // Only a file that is really absent may be replaced from GitHub; any read error on an
    // existing file stops the run, so verified results added here are never overwritten.
    const { data: listing, error: listErr } = await storage.list("loto7", { search: "snapshot.json", limit: 10 });
    if (listErr) throw new Error(`Listing the data folder failed: ${listErr.message || "unknown"}`);
    if ((listing ?? []).some((f) => f.name === "snapshot.json")) {
      const { data: blob, error: readErr } = await storage.download(SNAPSHOT);
      if (readErr || !blob) throw new Error(`Reading the data file failed: ${readErr?.message || "unknown"}`);
      current = JSON.parse(await blob.text());
    }

    // 2. research system's copy on GitHub
    try {
      const loaded = JSON.parse(await download(GITHUB_SNAPSHOT)) as Snapshot;
      const candidate = current ? withCloudLocks(loaded, current) : loaded;
      if (!current) {
        const problem = checkSnapshot(candidate);
        if (problem) throw new Error(`GitHub copy failed checks: ${problem}`);
        current = candidate;
        changed = true;
        log.push(`started from GitHub copy (draws to #${candidate.draws.length})`);
      } else {
        const problem = acceptable(current, candidate);
        const newer = candidate.draws.length > current.draws.length ||
          (candidate.draws.length === current.draws.length && candidate.publishedAt > current.publishedAt);
        if (!problem && newer) {
          // The research system does not record the carryover; keep ours while it is for the same draw.
          const pool = candidate.pool ?? (current.pool?.draw === candidate.next.draw ? current.pool : null);
          current = { ...candidate, pool, cloudScores: mergeScores(candidate, current) };
          changed = true;
          log.push(`took newer GitHub copy (published ${candidate.publishedAt})`);
        } else {
          if (problem && problem !== "older") log.push(`GitHub copy ignored: ${problem}`);
          // An older copy can still hold scores this file lost.
          const scores = checkSnapshot(candidate) ? current.cloudScores ?? [] : mergeScores(current, candidate);
          if (JSON.stringify(scores) !== JSON.stringify(current.cloudScores ?? [])) {
            // The app only takes a file with a newer date.
            current = { ...current, cloudScores: scores, publishedAt: now };
            changed = true;
            log.push(`restored live scores for ${scores.map((s) => `#${s.draw}`).join(", ")}`);
          }
        }
      }
    } catch (e) {
      log.push(`GitHub copy not read: ${e instanceof Error ? e.message : e}`);
      if (!current) throw new Error("No data file yet and the GitHub copy could not be read");
    }

    // 3. new official results, cross-checked
    let index: Map<number, Draw> | null = null;
    for (let i = 0; i < MAX_NEW_DRAWS; i++) {
      const n = current.draws.length + 1;
      index ??= recentDraws(await download(HISTORY_URL));
      const listed = index.get(n);
      if (!listed) { log.push(`draw #${n} not published yet`); break; }
      const { draw, prizes, carryover } = detailedDraw(await download(DETAIL_URL(n)), n);
      if (JSON.stringify(draw) !== JSON.stringify(listed)) throw new Error(`The two sources disagree about draw ${n}`);
      current = addVerifiedDraw(current, draw, prizes, carryover, now);
      changed = true;
      log.push(`added verified draw #${n} (${draw[1]})`);
    }

    // 4. the cloud's own lines for the next draw
    const locked = lockCloudLines(current, now);
    if (locked) {
      current = locked;
      changed = true;
      log.push(`locked 2 cloud lines for draw #${current.next.draw} (cutoff ${current.next.cutoff})`);
    }

    // 5. save
    const problem = checkSnapshot(current);
    if (problem) throw new Error(`Result failed checks: ${problem}`);
    if (changed) {
      const { error } = await storage.upload(SNAPSHOT, JSON.stringify(current), {
        upsert: true, contentType: "application/json", cacheControl: "60",
      });
      if (error) throw new Error(`Saving the data file failed: ${error.message}`);
    }
    const status = { ok: true, checkedAt: now, latestDraw: current.draws.length, nextDraw: current.next.draw, changed, log };
    await storage.upload(STATUS, JSON.stringify(status), { upsert: true, contentType: "application/json", cacheControl: "60" });
    return json(200, status);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("loto7-sync failed:", message, log);
    return json(500, { ok: false, error: message.slice(0, 300), log });
  }
});
