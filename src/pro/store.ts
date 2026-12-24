import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import * as iap from './iap';

const KEY = 'loto-intelligence.pro';
export type ProNote = 'pending' | 'failed' | 'nothing' | 'restored' | 'unreachable' | null;
type State = { pro: boolean; price: string | null; busy: boolean; note: ProNote };
let state: State = { pro: false, price: null, busy: false, note: null };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};
const setPro = (pro: boolean) => {
  if (pro !== state.pro) set({ pro });
  AsyncStorage.setItem(KEY, pro ? '1' : '0').catch(() => {});
};

/** Ask Apple. If Apple can't be reached, the last known answer stays, so Pro also works offline. */
async function refresh(): Promise<boolean> {
  try {
    setPro(await iap.isOwned());
    return true;
  } catch {
    return false;
  }
}
const loadPrice = () => iap.price().then((price) => { if (price) set({ price }); }).catch(() => {});

let started: Promise<void> | null = null;
/** Resolves once we know whether to show ads: the saved answer first, then Apple's. */
export function startPro(): Promise<void> {
  started ??= (async () => {
    if ((await AsyncStorage.getItem(KEY).catch(() => null)) === '1') set({ pro: true });
    try {
      const connected = await iap.connect((e) => {
        if (e === 'bought') { setPro(true); set({ busy: false, note: null }); }
        else set({ busy: false, note: e === 'cancelled' ? null : e });
      });
      if (!connected) return;
      AppState.addEventListener('change', (s) => { if (s === 'active') { refresh(); if (!state.price) loadPrice(); } });
      await refresh();
      loadPrice();
    } catch {}
  })();
  return started;
}

async function run(action: () => Promise<ProNote>) {
  if (state.busy) return;
  set({ busy: true, note: null });
  let note: ProNote = 'failed';
  try { note = await action(); } catch {}
  // A purchase that arrived while waiting has already cleared the message.
  set({ busy: false, note: state.pro && note !== 'restored' ? null : note });
}

/** The result comes through the listener above; requestPurchase only opens Apple's sheet. */
export async function buyPro() {
  if (state.busy) return;
  set({ busy: true, note: null });
  try {
    await iap.buy();
    set({ busy: false });
  } catch {
    // The listener has already said why (cancelled, pending or failed); only fill the gap if it did not.
    if (state.busy) set({ busy: false, note: 'failed' });
  }
}
export const restorePro = () => run(async () => {
  await iap.restore();
  if (!(await refresh())) return 'unreachable';
  return state.pro ? 'restored' : 'nothing';
});
export const redeemPro = () => run(async () => {
  await iap.redeem();
  await refresh();
  return null;
});
export const retryPrice = () => run(async () => {
  await loadPrice();
  return state.price ? null : 'unreachable';
});

export const usePro = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
export const isPro = () => state.pro;
