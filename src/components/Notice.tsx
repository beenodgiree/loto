import { Text, View } from 'react-native';
import { useLang } from '../i18n';
import { C } from '../theme';

/** Shown wherever predictions appear. */
export function Notice() {
  const { t } = useLang();
  return (
    <View style={{ backgroundColor: C.amberBg, borderRadius: 12, padding: 12, gap: 4 }} accessibilityRole="summary">
      <Text style={{ color: C.amber, fontWeight: '800' }}>{t('Research only', '研究目的のみ')}</Text>
      <Text style={{ color: C.text, lineHeight: 20 }}>
        {t('No method here has been shown to beat random selection. Every LOTO 7 line has the same 1 in 10,295,472 chance of matching all seven. This app does not sell tickets.',
          'ここにあるどの方法も、ランダムな選び方より優れていることは示されていません。ロト7の1等の確率はどの組み合わせでも10,295,472分の1です。このアプリは宝くじを販売しません。')}
      </Text>
    </View>
  );
}
