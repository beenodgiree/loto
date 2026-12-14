import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Balls, Button, Card, H2, Meta, P, Row, Screen, Tag, styles } from '../src/components/ui';
import { useData } from '../src/data/store';
import { jst, useLang } from '../src/i18n';
import { C } from '../src/theme';

const yen = (v: number | null) => (v == null ? null : '¥' + v.toLocaleString('en-US'));

export default function Results() {
  const { data } = useData();
  const { t } = useLang();
  const latest = data.draws[data.draws.length - 1];
  const [n, date, mains, bonus] = latest;
  const cutoffPassed = Date.now() > new Date(data.next.cutoff).getTime();

  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(20);
  const list = useMemo(() => {
    const q = query.trim();
    const rows = [...data.draws].reverse();
    if (!q) return rows.slice(0, shown);
    return rows.filter(([d, day, m]) => String(d) === q || day.includes(q) || m.includes(Number(q))).slice(0, 60);
  }, [data.draws, query, shown]);

  return (
    <Screen title={t('LOTO 7 results', 'ロト7 抽せん結果')}
      intro={t('Official winning numbers, as verified by the Loto Intelligence research system.',
        'Loto Intelligenceの研究システムで検証した公式の当せん番号です。')}>
      <Card accent="green">
        <Tag kind="official">{t('OFFICIAL RESULT', '公式結果')}</Tag>
        <Text style={{ color: C.text, fontSize: 26, fontWeight: '800' }}>
          #{n} <Text style={{ color: C.muted, fontSize: 16, fontWeight: '400' }}>{date}</Text>
        </Text>
        <Balls items={mains} kind="official" size={40} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ color: C.muted }}>{t('Bonus', 'ボーナス')}</Text>
          <Balls items={bonus} kind="bonus" size={32} />
        </View>
        {data.latestPrizes ? (
          <View style={{ marginTop: 4 }}>
            {data.latestPrizes.map((v, i) => (
              <Row key={i} label={t(`Tier ${i + 1}`, `${i + 1}等`)} value={yen(v) ?? t('No winner (carry-over)', '該当なし')} />
            ))}
          </View>
        ) : null}
      </Card>

      <Card>
        <H2>{t(`Next draw · #${data.next.draw}`, `次回 · 第${data.next.draw}回`)}</H2>
        {cutoffPassed ? (
          <>
            <Tag kind="info">{t('AWAITING VERIFIED RESULT', '検証済み結果を待っています')}</Tag>
            <P muted>
              {t(`Drawn on ${jst(data.next.cutoff, false)}. The result appears here after the research system has checked it.`,
                `${jst(data.next.cutoff, false)}に抽せん済みです。研究システムが確認した後にここに表示されます。`)}
            </P>
          </>
        ) : (
          <P muted>
            {t(`Prediction lock: ${jst(data.next.cutoff)}. Draw broadcast from 18:45 JST.`,
              `予測の締め切り：${jst(data.next.cutoff)}。抽せん放送は18:45から。`)}
          </P>
        )}
      </Card>

      <H2>{t('Archive', '過去の結果')}</H2>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('Draw number, date or a number (e.g. 512, 2024-05, 17)', '回・日付・数字（例：512、2024-05、17）')}
        placeholderTextColor={C.muted}
        keyboardType="default"
        style={{ color: C.text, borderColor: C.control, borderWidth: 1, borderRadius: 10, padding: 12, backgroundColor: C.panel }}
        accessibilityLabel={t('Search the archive', '過去の結果を検索')}
      />
      {list.map(([d, day, m, b]) => (
        <View key={d} style={[styles.card, { paddingVertical: 12 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: C.text, fontWeight: '700' }}>#{d}</Text>
            <Meta>{day}</Meta>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <Balls items={m} kind="official" size={30} />
            <Text style={{ color: C.muted, fontSize: 12 }}>+</Text>
            <Balls items={b} kind="bonus" size={26} />
          </View>
        </View>
      ))}
      {!query && shown < data.draws.length ? (
        <Button label={t('Show 40 more', 'さらに40回表示')} onPress={() => setShown(shown + 40)} />
      ) : null}
      {query && !list.length ? <P muted>{t('No matching draws.', '該当する回はありません。')}</P> : null}
      <Pressable onPress={() => setQuery('')} accessibilityRole="button">
        {query ? <Text style={{ color: C.green }}>{t('Clear search', '検索をクリア')}</Text> : null}
      </Pressable>
    </Screen>
  );
}
