import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import bundled from '../../assets/data/snapshot.json';
import type { Snapshot } from './types';

const CACHE_KEY = 'loto-intelligence.snapshot';
const CHECKED_KEY = 'loto-intelligence.checkedAt';
const BUNDLED = bundled as unknown as Snapshot;
/** Don't ask the server again within this time when the app returns to the foreground. */
const MIN_GAP_MS = 5 * 60 * 1000;

/** Address of the published snapshot.json (Supabase Storage, public and read-only; not a secret). */
const DEFAULT_DATA_URL = 'https://obaqdkcrpvrtejxrstxq.supabase.co/storage/v1/object/public/loto-public/loto7/snapshot.json';
export const DATA_URL: string = (Constants.expoConfig?.extra as { dataUrl?: string } | undefined)?.dataUrl || DEFAULT_DATA_URL;

const valid = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 37;

/** Same checks as the website build: complete archive, valid numbers, next draw follows latest. */
export function checkSnapshot(s: Snapshot): string | null {
  if (s?.schema !== 1 || s.game !== 'loto7' || !Array.isArray(s.draws) || !s.draws.length) return 'format';
  for (let i = 0; i < s.draws.length; i++) {
    const [n, , mains, bonus] = s.draws[i];
    const all = [...mains, ...bonus];
    if (n !== i + 1 || mains.length !== 7 || bonus.length !== 2 || new Set(all).size !== 9 || !all.every(valid))
      return `draw ${n}`;
  }
  if (s.next.draw !== s.draws[s.draws.length - 1][0] + 1) return 'next draw';
  for (const p of s.next.predictions)
    if (p.line.length !== 7 || new Set(p.line).size !== 7 || !p.line.every(valid)) return `line ${p.name}`;
  if (!s.reverse || !Array.isArray(s.reverse.draws) || !Array.isArray(s.reverse.stages)) return 'reverse lab';
  return null;
}

/**
 * A downloaded snapshot may only move forward. For the same upcoming draw, every
 * locked line the app already shows must be unchanged: locked forecasts are never edited.
 */
export function acceptable(current: Snapshot, incoming: Snapshot): string | null {
  const problem = checkSnapshot(incoming);
  if (problem) return problem;
  const curLast = current.draws.length;
  if (incoming.draws.length < curLast) return 'older';
  for (let i = 0; i < curLast; i++) {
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

export type SyncStatus = 'idle' | 'checking' | 'updated' | 'current' | 'offline' | 'rejected' | 'off';
type Ctx = { data: Snapshot; status: SyncStatus; checkedAt: string | null; refresh: (force?: boolean) => Promise<void> };
const DataContext = createContext<Ctx>({ data: BUNDLED, status: 'idle', checkedAt: null, refresh: async () => {} });

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Snapshot>(BUNDLED);
  const [status, setStatus] = useState<SyncStatus>(DATA_URL ? 'idle' : 'off');
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const dataRef = useRef(data);
  const busy = useRef(false);
  const lastTry = useRef(0);
  dataRef.current = data;

  const refresh = useCallback(async (force = false) => {
    if (!DATA_URL) return setStatus('off');
    if (busy.current || (!force && Date.now() - lastTry.current < MIN_GAP_MS)) return;
    busy.current = true;
    lastTry.current = Date.now();
    setStatus('checking');
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 15000);
      const res = await fetch(`${DATA_URL}?t=${Math.floor(Date.now() / 60000)}`, { signal: ctl.signal, headers: { 'Cache-Control': 'no-cache' } });
      clearTimeout(timer);
      if (!res.ok) throw new Error(String(res.status));
      const incoming = (await res.json()) as Snapshot;
      const now = new Date().toISOString();
      setCheckedAt(now);
      AsyncStorage.setItem(CHECKED_KEY, now).catch(() => {});
      const current = dataRef.current;
      const problem = acceptable(current, incoming);
      if (problem === 'older' || (!problem && incoming.publishedAt === current.publishedAt)) return setStatus('current');
      if (problem) return setStatus('rejected');
      setData(incoming);
      setStatus('updated');
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(incoming));
    } catch {
      setStatus('offline');
    } finally {
      busy.current = false;
    }
  }, []);

  // Saved copy first (instant, offline), then the server.
  useEffect(() => {
    (async () => {
      try {
        const [raw, when] = await Promise.all([AsyncStorage.getItem(CACHE_KEY), AsyncStorage.getItem(CHECKED_KEY)]);
        if (when) setCheckedAt(when);
        if (raw) {
          const cached = JSON.parse(raw) as Snapshot;
          if (!acceptable(BUNDLED, cached)) setData(cached);
        }
      } catch {}
      refresh(true);
    })();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  return <DataContext.Provider value={{ data, status, checkedAt, refresh }}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);

/** Main numbers matched by a line against a draw. */
export const hits = (line: number[], mains: number[]) => line.filter((n) => mains.includes(n));

/** Fair expectation of main matches for one 7-number line: 7 × 7/37. */
export const FAIR_MEAN = 49 / 37;

/** How many draws each number 1–37 appeared in (main numbers), and how long ago it last appeared. */
export function numberStats(draws: Snapshot['draws']) {
  const count = Array(38).fill(0);
  const last = Array(38).fill(0);
  for (const [n, , mains] of draws) for (const x of mains) { count[x]++; last[x] = n; }
  const latest = draws[draws.length - 1][0];
  return Array.from({ length: 37 }, (_, i) => ({ n: i + 1, count: count[i + 1], ago: last[i + 1] ? latest - last[i + 1] : null }));
}
