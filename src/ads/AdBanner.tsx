import { useState } from 'react';
import { Text, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { useLang } from '../i18n';
import { usePro } from '../pro/store';
import { C } from '../theme';
import { useAds } from './ads';
import { ADMOB } from './config';

const UNIT = __DEV__ ? ADMOB.testBannerUnitId : ADMOB.bannerUnitId;

/** One adaptive banner, clearly labelled as an ad, kept apart from the app's content. */
export function AdBanner() {
  const { ready, personalized } = useAds();
  const { pro } = usePro();
  const { t } = useLang();
  const [loaded, setLoaded] = useState(false);
  if (!ready || pro) return null;
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.panel, alignItems: 'center', display: loaded ? 'flex' : 'none' }}>
      <Text style={{ color: C.muted, fontSize: 9, letterSpacing: 0.8, alignSelf: 'flex-start', paddingHorizontal: 8, paddingTop: 2 }}>
        {t('AD', '広告')}
      </Text>
      <BannerAd
        unitId={UNIT}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: !personalized }}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={() => setLoaded(false)}
      />
    </View>
  );
}
