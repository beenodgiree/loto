import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import bundled from '../../assets/data/snapshot.json';
import type { Snapshot } from './types';

const CACHE_KEY = 'loto-intelligence.snapshot';
const BUNDLED = bundled as unknown as Snapshot;

/** Address of the published snapshot.json. Empty = use only the copy inside the app. */
export const DATA_URL: string = (Constants.expoConfig?.extra as { dataUrl?: string } | undefined)?.dataUrl ?? '';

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

type Status = 'idle' | 'checking' | 'updated' | 'current' | 'offline' | 'rejected' | 'off';
type Ctx = { data: Snapshot; status: Status; detail: string; refresh: () => Promise<void> };
const DataContext = createContext<Ctx>({ data: BUNDLED, status: 'idle', detail: '', refresh: async () => {} });

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Snapshot>(BUNDLED);
  const [status, setStatus] = useState<Status>(DATA_URL ? 'idle' : 'off');
  const [detail, setDetail] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(CACHE_KEY)
      .then((raw) => {
        if (!raw) return;
        const cached = JSON.parse(raw) as Snapshot;
        if (!acceptable(BUNDLED, cached)) setData(cached);
      })
      .catch(() => {});
  }, []);

  const refresh = useCallback(async () => {
    if (!DATA_URL) {
      setStatus('off');
      return;
    }
    setStatus('checking');
    try {
      const res = await fetch(DATA_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const incoming = (await res.json()) as Snapshot;
      const problem = acceptable(data, incoming);
      if (problem) {
        setStatus(problem === 'older' ? 'current' : 'rejected');
        setDetail(problem);
        return;
      }
      if (incoming.publishedAt === data.publishedAt) {
        setStatus('current');
        return;
      }
      setData(incoming);
      setStatus('updated');
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(incoming));
    } catch (e) {
      setStatus('offline');
      setDetail(String(e));
    }
  }, [data]);

  useEffect(() => {
    if (DATA_URL) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <DataContext.Provider value={{ data, status, detail, refresh }}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);

/** Main numbers matched by a line against a draw. */
export const hits = (line: number[], mains: number[]) => line.filter((n) => mains.includes(n));

/** Fair expectation of main matches for one 7-number line: 7 × 7/37. */
export const FAIR_MEAN = 49 / 37;
