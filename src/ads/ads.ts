// Starts Google Mobile Ads once, after asking Apple's tracking question.
// If the person says no (or iOS doesn't ask), only non-personalised ads are requested.
import { getTrackingPermissionsAsync, requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { useEffect, useState } from 'react';
import mobileAds, { MaxAdContentRating } from 'react-native-google-mobile-ads';

type AdsState = { ready: boolean; personalized: boolean };
let state: AdsState = { ready: false, personalized: false };
const listeners = new Set<(s: AdsState) => void>();
let started = false;

export async function startAds() {
  if (started) return;
  started = true;
  let personalized = false;
  try {
    const current = await getTrackingPermissionsAsync();
    const answer = current.status === 'undetermined' && current.canAskAgain ? await requestTrackingPermissionsAsync() : current;
    personalized = answer.granted;
  } catch {}
  try {
    await mobileAds().setRequestConfiguration({
      maxAdContentRating: MaxAdContentRating.T,
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
    });
    await mobileAds().initialize();
    state = { ready: true, personalized };
  } catch {
    state = { ready: false, personalized };
  }
  listeners.forEach((l) => l(state));
}

export function useAds(): AdsState {
  const [s, set] = useState(state);
  useEffect(() => {
    listeners.add(set);
    set(state);
    return () => { listeners.delete(set); };
  }, []);
  return s;
}
