// AdMob settings for Loto Intelligence (same AdMob account as Kitti, its own app entry).
// The App ID is also written into Info.plist by the react-native-google-mobile-ads plugin (app.json).
// Development builds (__DEV__) always use Google's public test unit: never a real ad, safe to tap.

export const ADMOB = {
  iosAppId: 'ca-app-pub-8940782895150595~1025115398',
  /** AdMob → Loto Intelligence → Ad units → "Loto banner". */
  bannerUnitId: 'ca-app-pub-8940782895150595/5981928605',
  /** Google's documented iOS adaptive-banner test unit. */
  testBannerUnitId: 'ca-app-pub-3940256099942544/2435281174',
} as const;
