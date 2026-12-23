import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { ScrollView } from 'react-native';
import { Button, Card, Chip, Freshness, H2, Histogram, Meta, P, Row, Screen, Tag } from '../src/components/ui';
import { groupLabel, statusLabel } from '../src/labels';
import { FAIR_MEAN, useData } from '../src/data/store';
import type { MethodRecord } from '../src/data/types';
import { useLang } from '../src/i18n';
import { C } from '../src/theme';

const STUDY: Record<string, [string, string]> = {
  'error-interaction': ['Learning from past prediction errors', '過去の予測誤差からの学習'],
  'predraw-weather': ['Weather and calendar before the draw', '抽せん前の天気と暦'],
  'predraw-venue': ['Advance venue notices', '会場の事前告知'],
  'five-number-overlap': ['Five-number overlap swap', '5個の重なりによる入れ替え'],
};

const best = (h: number[]) => h.reduce((b, c, i) => (c > 0 ? i : b), 0);

function MethodCard({ m }: { m: MethodRecord }) {
  const { t, lang } = useLang();
  const above = m.mean > FAIR_MEAN;
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: C.text, fontWeight: '700', flex: 1 }}>{lang === 'ja' ? m.nameJa || m.name : m.name}</Text>
        <Tag kind={m.status === 'Rejected' ? 'warn' : 'info'}>{statusLabel(m.status, lang).toUpperCase()}</Tag>
      </View>
      <Meta>{t(`Draws ${m.first}–${m.last} · ${m.draws} lines`, `第${m.first}〜${m.last}回 · ${m.draws}本`)}</Meta>
      <Row label={t('Average main matches', '平均一致数')} value={`${m.mean.toFixed(3)} (${above ? '+' : ''}${(m.mean - FAIR_MEAN).toFixed(3)} ${t('vs random', '対ランダム')})`} />
      <Row label={t('Best single draw', '最高一致')} value={`${best(m.histogram)}/7`} />
      <Histogram counts={m.histogram} />
    </Card>
  );
}

export default function Accuracy() {
  const { data } = useData();
  const { t, lang } = useLang();
  const groups = useMemo(() => [...new Set(data.replay.map((m) => m.group))], [data.replay]);
  const [group, setGroup] = useState(groups.find((g) => g.startsWith('Version 2')) ?? groups[0]);
  const cloud = data.cloudScores ?? [];
  const exact = [...data.replay, ...data.prospective].reduce((s, m) => s + (m.histogram[7] ?? 0), 0)
    + cloud.reduce((s, c) => s + c.scores.filter((x) => x.matches === 7).length, 0);
  const six = data.replay.reduce((s, m) => s + (m.histogram[6] ?? 0), 0);
  const liveDraws = Math.max(0, ...data.prospective.map((m) => m.draws)) + cloud.length;

  return (
    <Screen title={t('Historical accuracy', '過去の精度')}
      intro={t('How every method has actually performed, including the ones that failed. Random selection is the yardstick.',
        '失敗した方法も含め、すべての方法の実際の成績です。基準はランダムな選び方です。')}>
      <Freshness />
      <Card accent="green">
        <Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>
          {t(`${exact} exact 7/7 matches`, `7/7の完全一致：${exact}回`)}
        </Text>
        <P>
          {t(`Across every recorded line, no method has matched all seven numbers. The best any past-data replay reached was ${six ? '6/7' : 'below 6/7'}. A random line averages ${FAIR_MEAN.toFixed(3)} matching numbers.`,
            `記録されたすべての予測で、7個すべてが一致したことはありません。過去データでの再検証の最高は${six ? '6/7' : '6/7未満'}でした。ランダムな予測の平均一致数は${FAIR_MEAN.toFixed(3)}個です。`)}
        </P>
      </Card>

      <H2>{t('Live record (locked before the draw)', 'ライブ記録（抽せん前に登録）')}</H2>
      <P muted>
        {t(`These lines were locked before each cutoff and scored afterwards. So far ${liveDraws} draw${liveDraws === 1 ? ' has' : 's have'} been scored, far too few to judge any method.`,
          `締め切り前に登録し、抽せん後に採点した記録です。採点済みはまだ${liveDraws}回で、評価するには少なすぎます。`)}
      </P>
      <Card>
        {data.prospective.map((m) => (
          <Row key={m.group + m.name} label={lang === 'ja' ? m.nameJa || m.name : m.name} value={`${m.mean.toFixed(1)} · ${t('best', '最高')} ${best(m.histogram)}/7`} />
        ))}
      </Card>

      {[...cloud].reverse().map((c) => {
        const mean = c.scores.reduce((s, x) => s + x.matches, 0) / c.scores.length;
        return (
          <Card key={c.draw}>
            <Text style={{ color: C.text, fontWeight: '700' }}>{t(`Draw #${c.draw} · ${c.scores.length} lines`, `第${c.draw}回 · ${c.scores.length}本`)}</Text>
            <Row label={t('Average matches', '平均一致数')} value={`${mean.toFixed(2)} (${t('random', 'ランダム')} ${FAIR_MEAN.toFixed(2)})`} />
            {[...c.scores].sort((a, b) => b.matches - a.matches).map((x) => (
              <Row key={x.name} label={lang === 'ja' ? x.nameJa || x.name : x.name} value={`${x.matches}/7`} />
            ))}
          </Card>
        );
      })}

      <H2>{t('The big test', '大規模な検証')}</H2>
      <Card>
        <P>{t('We predicted every draw from #1, one by one, and recorded why each number was missed.', '第1回から1回ずつ予測し、外した数字の理由をすべて記録しました。')}</P>
        <Button label={t('See the 708-draw test', '708回の検証を見る')} onPress={() => router.navigate('/history')} />
      </Card>

      <H2>{t('Past-data replays', '過去データでの再検証')}</H2>
      <P muted>
        {t('Each method predicted earlier draws using only results available before them. Replays reuse known history, so they are weaker evidence than the live record.',
          '各方法が、その時点までの結果だけを使って過去の回を予測しました。既知の履歴を使うため、ライブ記録より弱い証拠です。')}
      </P>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {groups.map((g) => <Chip key={g} label={groupLabel(g, lang)} on={g === group} onPress={() => setGroup(g)} />)}
      </ScrollView>
      {data.replay.filter((m) => m.group === group).map((m) => <MethodCard key={m.group + m.name} m={m} />)}

      <H2>{t('Tests of new ideas', '新しい仮説の検証')}</H2>
      <P muted>{t('Each idea was compared with Frozen V2 and random selection on the same draws. Average main matches · draws.',
        '各仮説を同じ回で凍結版V2・ランダムと比較しました。平均一致数 · 回数。')}</P>
      {data.studies.map((s) => (
        <Card key={s.id}>
          <Text style={{ color: C.text, fontWeight: '700' }}>{STUDY[s.id] ? t(...STUDY[s.id]) : s.methods[0]?.group ?? s.id}</Text>
          {s.methods.map((m) => (
            <Row key={m.name} label={`${lang === 'ja' ? m.nameJa || m.name : m.name} (${statusLabel(m.status, lang)})`} value={`${m.mean.toFixed(3)} · ${m.draws}`} />
          ))}
        </Card>
      ))}
    </Screen>
  );
}
