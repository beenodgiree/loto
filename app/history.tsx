import { router } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import test from '../assets/data/history-test.json';
import { Balls, Button, Card, H2, Histogram, Meta, More, P, Row, Screen, Tag } from '../src/components/ui';
import { FAIR_MEAN, useData } from '../src/data/store';
import { useLang } from '../src/i18n';
import { C, mono } from '../src/theme';

type Test = { draws: [number[], number[]][]; matches: number[]; reasons: [string, string][]; patterns: [string, string, number, number, number][] };
const T = test as unknown as Test;
const COUNT = T.draws.length;
const total = T.matches.reduce((a, b) => a + b, 0);
const HIST = Array.from({ length: 8 }, (_, k) => T.matches.filter((m) => m === k).length);
const fourPlus = HIST.slice(4).reduce((a, b) => a + b, 0);
const STEP = 118; // six equal parts
const PARTS = Array.from({ length: COUNT / STEP }, (_, i) => T.matches.slice(i * STEP, (i + 1) * STEP).reduce((a, b) => a + b, 0) / STEP);
const switched = T.patterns.filter((p) => !p[4]).length;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export default function HistoryTest() {
  const { data } = useData();
  const { t, lang } = useLang();
  const max = Math.min(COUNT, data.draws.length);
  const [draw, setDraw] = useState(max);
  const [typed, setTyped] = useState(String(max));
  const go = (n: number) => { const v = Math.min(max, Math.max(1, n)); setDraw(v); setTyped(String(v)); };
  const [line, why] = T.draws[draw - 1];
  const [, date, mains] = data.draws[draw - 1];
  const missed = mains.filter((n) => !line.includes(n));

  return (
    <Screen title={t(`We tested ${COUNT} draws`, `${COUNT}回を検証`)}
      intro={t('A learning model predicted every draw from #1 using only earlier results, then learned from its mistakes. This is everything we found.',
        '学習するモデルが、第1回から各回をそれ以前の結果だけで予測し、間違いから学びました。その結果をすべて公開します。')}>
      <Button label={t('‹ Accuracy', '‹ 精度')} onPress={() => router.navigate('/accuracy')} />
      <Card accent="green">
        <Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>{t('It did not beat random picks', 'ランダムを上回りませんでした')}</Text>
        <Row label={t('Average matches, learning model', '平均一致数（学習モデル）')} value={(total / COUNT).toFixed(2)} strong />
        <Row label={t('Average matches, random', '平均一致数（ランダム）')} value={FAIR_MEAN.toFixed(2)} />
        <Row label={t('Draws with 4 or more', '4個以上一致した回')} value={t(`${fourPlus} (random: about ${Math.round(COUNT * 0.01471)})`, `${fourPlus}回（ランダム：約${Math.round(COUNT * 0.01471)}回）`)} />
        <Histogram counts={HIST} />
      </Card>

      <H2>{t('Did it get better as it learned?', '学習で良くなったか')}</H2>
      <P muted>{t(`Average matches in each group of ${STEP} draws. Learning would show as a rising line of numbers.`, `${STEP}回ごとの平均一致数です。学習の効果があれば、数字が上がっていくはずです。`)}</P>
      <Card>
        {PARTS.map((m, i) => (
          <Row key={i} label={t(`Draws ${i * STEP + 1}–${(i + 1) * STEP}`, `第${i * STEP + 1}〜${(i + 1) * STEP}回`)} value={m.toFixed(2)} />
        ))}
      </Card>

      <H2>{t('Check any draw', '回を選んで確認')}</H2>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Button label="‹" a11y={t('Previous draw', '前の回')} onPress={() => go(draw - 1)} />
        <TextInput value={typed} keyboardType="number-pad" returnKeyType="done" accessibilityLabel={t('Draw number', '抽せん回')}
          onChangeText={(v) => { setTyped(v); const n = parseInt(v, 10); if (n >= 1 && n <= max) setDraw(n); }}
          style={{ flex: 1, minWidth: 0, color: C.text, borderColor: C.control, borderWidth: 1, borderRadius: 10, padding: 11, textAlign: 'center', backgroundColor: C.panel, fontSize: 16 }} />
        <Button label="›" a11y={t('Next draw', '次の回')} onPress={() => go(draw + 1)} />
      </View>
      <Card>
        <Meta>{t(`Draw #${draw} · ${date}`, `第${draw}回 · ${date}`)}</Meta>
        <Tag kind="official">{t('OFFICIAL RESULT', '公式結果')}</Tag>
        <Balls items={mains} kind="official" size={34} />
        <Tag kind="simulated">{t('REPLAY · MADE LATER FROM PAST DATA', '再検証 · 過去データで後から作成')}</Tag>
        <Balls items={line} kind={(n) => (mains.includes(n) ? 'predictedHit' : 'predicted')} size={34} />
        <Row label={t('Matches', '一致数')} value={`${7 - missed.length}/7`} strong={missed.length <= 3} />
        <Text style={{ color: C.text, fontWeight: '700' }}>{t('Why the model missed the others', 'モデルが他の数字を外した理由')}</Text>
        {missed.map((n, i) => (
          <View key={n} style={{ flexDirection: 'row', gap: 10 }}>
            <Text style={{ color: C.green, fontWeight: '800', fontSize: 14, ...mono }}>{String(n).padStart(2, '0')}</Text>
            <Text style={{ color: C.muted, fontSize: 14, flex: 1 }}>{T.reasons[why[i]][lang === 'ja' ? 1 : 0]}</Text>
          </View>
        ))}
        <P muted>{t('This is the clue that pushed the number down in the model, not the reason the ball was drawn.', 'モデルがその数字の評価を下げた手がかりです。その数字が抽せんされた理由ではありません。')}</P>
      </Card>

      <H2>{t('Is there a pattern in the misses?', '外れ方にパターンはあるか')}</H2>
      <P muted>{t(`We checked ${T.patterns.length} types of number. Random is 18.9% for each. ${switched} moved from one side of random to the other; the rest stayed within normal luck.`,
        `${T.patterns.length}種類の数字を調べました。ランダムならどれも18.9%です。${switched}種類は前半と後半で逆になり、残りも偶然の範囲内でした。`)}</P>
      <Card>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={[th, { flex: 1 }]}>{t('Drawn how often', '出現率')}</Text>
          <Text style={[th, num]}>1–400</Text>
          <Text style={[th, num]}>401–708</Text>
        </View>
        <More items={T.patterns} initial={8} moreLabel={(r) => t(`Show ${r} more`, `さらに${r}件を表示`)}
          render={(p: Test['patterns'][number]) => (
            <View key={p[0]} style={{ flexDirection: 'row', gap: 8 }} accessible>
              <Text style={{ flex: 1, color: C.text, fontSize: 14 }}>{lang === 'ja' ? p[1] : p[0]}</Text>
              <Text style={[num, { color: C.muted }]}>{pct(p[2])}</Text>
              <Text style={[num, { color: C.muted }]}>{pct(p[3])}</Text>
            </View>
          )} />
      </Card>
    </Screen>
  );
}

const th = { color: C.muted, fontSize: 12, fontWeight: '700' as const };
const num = { width: 62, textAlign: 'right' as const, fontSize: 13, ...mono };
