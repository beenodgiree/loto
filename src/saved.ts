import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import type { Draw, Snapshot } from './data/types';

/** Lines kept for one draw. They stay on this phone and are checked when the result arrives. */
export type SavedSet = {
  id: string;
  draw: number;
  lines: number[][];
  /** Prize per winner for tiers 1–6, kept from the result because only the newest draw's prizes are published. */
  prizes?: (number | null)[];
  /** Tickets only: prize money typed in by the person, for draws whose prize amounts the app does not have. */
  won?: number;
};

const EMPTY: SavedSet[] = [];
const isLine = (l: unknown) => Array.isArray(l) && l.length === 7 && new Set(l).size === 7 && l.every((n) => Number.isInteger(n) && n >= 1 && n <= 37);
export const sameLines = (a: number[][], b: number[][]) => JSON.stringify(a) === JSON.stringify(b);

function lineStore(key: string) {
  let sets = EMPTY;
  let loading: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const put = (next: SavedSet[]) => {
    sets = next;
    listeners.forEach((l) => l());
  };
  /** Read the list once. Every change waits for this, so it can't overwrite lines not read yet. */
  const load = () => {
    loading ??= AsyncStorage.getItem(key).then((raw) => {
      const found = raw ? (JSON.parse(raw) as SavedSet[]) : [];
      put(found.filter((s) => s && Number.isInteger(s.draw) && Array.isArray(s.lines) && s.lines.length > 0 && s.lines.every(isLine)));
    }).catch(() => {});
    return loading;
  };
  const change = async (edit: (now: SavedSet[]) => SavedSet[]) => {
    await load();
    const next = edit(sets);
    if (next === sets) return;
    put(next);
    await AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
  };
  return {
    add: (draw: number, lines: number[][]) =>
      change((now) => (now.some((s) => s.draw === draw && sameLines(s.lines, lines)) ? now
        : [{ id: `${draw}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, draw, lines }, ...now])),
    remove: (id: string) => change((now) => now.filter((s) => s.id !== id)),
    setWon: (id: string, won: number | undefined) => change((now) => now.map((s) => (s.id === id ? { ...s, won } : s))),
    /** The list, newest first. Also keeps the prize amounts of a draw while they are published. */
    use(data: Snapshot): SavedSet[] {
      const list = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => sets, () => EMPTY);
      useEffect(() => { load(); }, []);
      const latest = data.draws[data.draws.length - 1][0];
      const prizes = data.latestPrizes;
      useEffect(() => {
        if (prizes?.length !== 6 || !list.some((s) => s.draw === latest && !s.prizes)) return;
        change((now) => now.map((s) => (s.draw === latest && !s.prizes ? { ...s, prizes } : s)));
      }, [list, latest, prizes]);
      return list;
    },
  };
}

/** Smart Lines sets kept for a draw (free). */
const savedLines = lineStore('loto-intelligence.saved-lines');
export const saveLines = savedLines.add;
export const removeLines = savedLines.remove;
export const useSaved = savedLines.use;

/** Tickets the person really bought (Pro). */
const ticketStore = lineStore('loto-intelligence.tickets');
export const addTicket = ticketStore.add;
export const removeTicket = ticketStore.remove;
export const setTicketWon = ticketStore.setWon;
export const useTickets = ticketStore.use;

/** LOTO 7 prize tier (1–6) for a line, or 0 for no prize. */
export function prizeTier(line: number[], [, , mains, bonus]: Draw): number {
  const m = line.filter((n) => mains.includes(n)).length;
  const b = line.some((n) => bonus.includes(n));
  if (m === 7) return 1;
  if (m === 6) return b ? 2 : 3;
  if (m === 5) return 4;
  if (m === 4) return 5;
  return m === 3 && b ? 6 : 0;
}

export type CheckedLine = { no: number; line: number[]; matches: number; tier: number };
export type Checked = { draw: Draw; lines: CheckedLine[]; best: number; won: number; paid: number | null };

/** Money won on a ticket: what the person typed, or worked out from the published prizes. Null while unknown. */
export const ticketWon = (set: SavedSet, done: Checked | null): number | null => (done ? set.won ?? done.paid : null);

/** Compare a saved set with the official numbers. Null while the result is not in yet. */
export function check(set: SavedSet, data: Snapshot): Checked | null {
  const draw = data.draws[set.draw - 1];
  if (!draw) return null;
  const lines = set.lines.map((line, i) => ({ no: i + 1, line, matches: line.filter((n) => draw[2].includes(n)).length, tier: prizeTier(line, draw) }));
  const winners = lines.filter((l) => l.tier);
  const amounts = winners.map((l) => set.prizes?.[l.tier - 1] ?? null);
  return {
    draw,
    lines: [...lines].sort((a, b) => (a.tier || 9) - (b.tier || 9) || b.matches - a.matches || a.no - b.no),
    best: Math.max(...lines.map((l) => l.matches)),
    won: winners.length,
    paid: amounts.includes(null) ? null : (amounts as number[]).reduce((x, y) => x + y, 0),
  };
}
