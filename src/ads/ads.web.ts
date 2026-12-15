// No ads on the web preview.
export async function startAds() {}
export function useAds() {
  return { ready: false, personalized: false };
}
