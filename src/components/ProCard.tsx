import { router } from 'expo-router';
import { Text } from 'react-native';
import { useLang } from '../i18n';
import { usePro } from '../pro/store';
import { C } from '../theme';
import { Button, Card, P } from './ui';

/** Small way into the Pro page. */
export function ProCard() {
  const { t } = useLang();
  const { pro } = usePro();
  return (
    <Card>
      <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>{pro ? t('Your tickets', 'あなたのくじ') : 'Loto Intelligence Pro'}</Text>
      <P muted>{pro ? t('Check your tickets, see what you spent and won, and set the draw-night alert.', 'くじの照合、使った金額と当せん金の記録、抽せん日のお知らせの設定ができます。')
        : t('No ads, check your own tickets, keep a money record, and get a draw-night alert. One payment.', '広告なし、自分のくじの照合、お金の記録、抽せん日のお知らせ。1回の支払いだけです。')}</P>
      <Button label={pro ? t('Open', '開く') : t('See Pro', 'Proを見る')} onPress={() => router.navigate('/pro')} />
    </Card>
  );
}
