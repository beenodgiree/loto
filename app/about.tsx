import Constants from 'expo-constants';
import { Linking, Text, View } from 'react-native';
import { ProCard } from '../src/components/ProCard';
import { Button, Card, Chip, H2, Meta, P, Row, Screen } from '../src/components/ui';
import { DATA_URL, useData } from '../src/data/store';
import { jst, useLang } from '../src/i18n';
import { C } from '../src/theme';

export default function About() {
  const { data, status, checkedAt, refresh } = useData();
  const { t, lang, setLang } = useLang();
  const last = data.draws[data.draws.length - 1];
  const statusText: Record<string, string> = {
    off: t('Updates not connected yet: showing the data inside this version of the app.', '更新先が未設定のため、アプリ内のデータを表示しています。'),
    idle: '',
    checking: t('Checking for new data…', '新しいデータを確認中…'),
    updated: t('Updated to the latest verified data.', '最新の検証済みデータに更新しました。'),
    current: t('You have the latest data.', '最新のデータです。'),
    offline: t('Could not reach the update server. Showing saved data.', '更新サーバーに接続できません。保存済みのデータを表示しています。'),
    rejected: t('A download failed its integrity checks and was ignored.', 'ダウンロードしたデータが整合性チェックに失敗したため、使用しませんでした。'),
  };

  return (
    <Screen title={t('About', 'このアプリについて')}>
      <H2>{t('Language', '言語')}</H2>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="English" on={lang === 'en'} onPress={() => setLang('en')} />
        <Chip label="日本語" on={lang === 'ja'} onPress={() => setLang('ja')} />
      </View>

      <ProCard />

      <H2>{t('Data', 'データ')}</H2>
      <Card>
        <Row label={t('Verified results through', '検証済みの結果')} value={`#${last[0]} · ${last[1]}`} />
        <Row label={t('Data updated', 'データ更新')} value={jst(data.publishedAt)} />
        <Row label={t('Last checked', '最終確認')} value={checkedAt ? jst(checkedAt) : '–'} />
        <Row label={t('Next draw', '次回')} value={`#${data.next.draw}`} />
        {statusText[status] ? <P muted>{statusText[status]}</P> : null}
        {DATA_URL ? <Button label={t('Check for updates', '更新を確認')} onPress={() => refresh(true)} disabled={status === 'checking'} /> : null}
      </Card>
      <P muted>{t('New results are added automatically: a server checks two public result sources every 30 minutes on draw days and adds a draw only when both agree. The same server locks one line from a learning model and one random line before every draw. Other experimental lines and Reverse Lab rankings come from the research system. No line is changed after it is locked.',
        '新しい結果は自動で追加されます。抽せん日にはサーバーが30分ごとに2つの公開情報源を確認し、両方が一致した場合のみ追加します。同じサーバーが毎回の抽せん前に、学習モデルの予測1本とランダムな1本を登録します。その他の実験的な予測と逆予測ラボの順位は研究システムから届きます。登録後に変更されることはありません。')}</P>

      <H2>{t('What this app is', 'このアプリの目的')}</H2>
      <Card>
        <P>{t('Loto Intelligence is a research project that records, before every LOTO 7 draw, what a set of statistical methods would have picked, then scores them honestly against the official result.',
          'Loto Intelligenceは、ロト7の各回の前に統計的な方法が選んだ数字を記録し、公式結果と正直に比較する研究プロジェクトです。')}</P>
        <P>{t('Lottery draws are designed to be random. After hundreds of tests, no method has shown a reliable advantage over random selection. Predictions are shown for research and entertainment only, and are never changed after their cutoff.',
          '宝くじの抽せんはランダムになるよう設計されています。数百の検証を行いましたが、ランダムな選び方より確実に優れた方法は見つかっていません。予測は研究と娯楽のためだけに表示し、締め切り後に変更することはありません。')}</P>
        <P>{t('This app does not sell tickets, take bets, or ask for any personal information. The only thing you can buy is the optional Pro upgrade, through Apple. The free version shows ads from Google AdMob; you can choose whether Google may use tracking to make them more relevant (Settings › Privacy & Security › Tracking).',
          'このアプリは宝くじの販売や賭けの受け付けを行わず、個人情報の入力も求めません。購入できるのは、Appleを通じた任意のProだけです。無料版ではGoogle AdMobの広告を表示します。広告の関連性を高めるトラッキングを許可するかどうかは選べます（設定 › プライバシーとセキュリティ › トラッキング）。')}</P>
        <Text style={{ color: C.green }} accessibilityRole="link" onPress={() => Linking.openURL('https://beenodgiree.github.io/loto/privacy.html')}>
          {t('Privacy Policy', 'プライバシーポリシー')}
        </Text>
      </Card>

      <H2>{t('Play responsibly', '節度を持って')}</H2>
      <Card>
        <P>{t('Only spend what you can afford to lose. If gambling is causing problems for you or someone close to you, help is available.',
          '失っても困らない金額の範囲で楽しんでください。ギャンブルで困っている場合は相談できます。')}</P>
        <Text style={{ color: C.green }} accessibilityRole="link"
          onPress={() => Linking.openURL('https://www.ncasa-japan.jp/you-do/treatment/treatment-map/')}>
          {t('Find a consultation centre near you (National Center for Addiction Services Administration)', '相談・治療機関を探す（依存症対策全国センター）')}
        </Text>
      </Card>

      <H2>{t('Sources', '出典')}</H2>
      <Card>
        <P muted>{t('Winning numbers and payouts are public LOTO 7 results, cross-checked between published sources by the research system. LOTO 7 is a lottery of Japan’s Takarakuji; this app is not affiliated with it.',
          '当せん番号と当せん金は公開されているロト7の結果で、研究システムが複数の公開情報源で照合しています。本アプリは宝くじの運営元とは関係ありません。')}</P>
      </Card>
      <Meta>Loto Intelligence · v{Constants.expoConfig?.version ?? ''}</Meta>
    </Screen>
  );
}
