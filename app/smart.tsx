import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { ProCard } from '../src/components/ProCard';
import { SavedLines } from '../src/components/SavedLines';
import { Balls, Button, Card, Chip, H2, Meta, More, P, Row, Screen, Tag } from '../src/components/ui';
import { useData } from '../src/data/store';
import { useLang } from '../src/i18n';
import { sameLines, saveLines, useSaved } from '../src/saved';
import { averageReturn, BUNDLED_POOL, LEARNED, LINE_COUNTS, LINE_PRICE, LineCount, makeLines, PAID_MORE, POPULARITY, randomChance, TESTED } from '../src/smart';
import { C, mono } from '../src/theme';

const KEY = 'loto-intelligence.smart-lines';
type Made = { count: LineCount; lines: number[][]; chance: number };
const make = (count: LineCount): Made => ({ count, ...makeLines(count) });
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const yen = (v: number) => `¥${Math.round(v).toLocaleString('en-US')}`;
const MOST = Math.max(...POPULARITY.map(Math.abs));

export default function SmartLines() {
  const { data } = useData();
  const { t } = useLang();
  const [made, setMade] = useState<Made>(() => make(10));

  // Keep the same lines until the person asks for new ones, so they can still read them at the counter.
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) setMade(JSON.parse(raw) as Made);
      else AsyncStorage.setItem(KEY, JSON.stringify(made));
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const renew = (count: LineCount) => {
    const next = make(count);
    setMade(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };

  const [four, five] = PAID_MORE[made.count];
  const next = data.next.draw;
  const closed = !!data.next.cutoff && Date.now() > new Date(data.next.cutoff).getTime();
  const isSaved = useSaved(data).some((s) => s.draw === next && sameLines(s.lines, made.lines));
  const pool = [data.pool, BUNDLED_POOL].find((p) => p?.draw === data.next.draw);
  const amount = (v: number) => t(v >= 1e9 ? `¥${v / 1e9} billion` : `¥${Math.round(v / 1e6)} million`, `${(v / 1e8).toFixed(v % 1e8 ? 1 : 0)}億円`);
  const meter = [
    { label: t('No carryover', 'キャリーオーバーなし'), v: 0, now: pool?.carryover === 0 },
    ...[1e9, 2e9, 3e9].map((v) => ({ label: amount(v), v, now: false })),
    ...(pool?.carryover ? [{ label: amount(pool.carryover), v: pool.carryover, now: true }] : []),
  ].sort((a, b) => a.v - b.v);

  return (
    <Screen title={t('Smart Lines', '賢い買い方')}
      intro={t('Lines that overlap less and use numbers fewer people pick. This is about getting more for your money, not predicting the draw.',
        '重なりが少なく、選ぶ人が少ない数字を使った組み合わせです。抽せん結果の予測ではなく、同じ金額をより有効に使うための方法です。')}>
      <View style={{ backgroundColor: C.amberBg, borderRadius: 12, padding: 12, gap: 4 }}>
        <Text style={{ color: C.amber, fontWeight: '800' }}>{t('You will usually lose money', '多くの場合、損をします')}</Text>
        <Text style={{ color: C.text, lineHeight: 20 }}>
          {t('Every line still has the same 1 in 10,295,472 jackpot chance. Only spend what you can afford to lose. This app does not sell tickets.',
            '1等の確率はどの組み合わせでも10,295,472分の1です。失っても困らない金額の範囲で楽しんでください。このアプリは宝くじを販売しません。')}
        </Text>
      </View>

      <H2>{t('Your lines', '組み合わせ')}</H2>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {LINE_COUNTS.map((n) => <Chip key={n} label={t(`${n} lines`, `${n}口`)} on={made.count === n} onPress={() => { if (made.count !== n) renew(n); }} />)}
      </View>
      <Card accent="green">
        <Row label={t('Chance at least one line gets 4+', 'どれかが4個以上一致する確率')} value={pct(made.chance)} strong />
        <Row label={t(`Same chance with ${made.count} random lines`, `ランダムな${made.count}口の場合`)} value={pct(randomChance(made.count))} />
        <Row label={t('Cost', '費用')} value={yen(made.count * LINE_PRICE)} />
        <P muted>{t(`So ${pct(1 - made.chance)} of the time, no line gets 4 or more.`, `つまり${pct(1 - made.chance)}の確率で、4個以上一致する口はありません。`)}</P>
      </Card>
      <Card>
        <Tag kind="info">{t('NOT A PREDICTION', '予測ではありません')}</Tag>
        <More key={made.count} items={made.lines} initial={20} moreLabel={(n) => t(`Show ${n} more lines`, `残り${n}口を表示`)}
          render={(line: number[], i) => (
            <View key={line.join('-')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: C.muted, width: 22, fontSize: 12, ...mono }}>{i + 1}</Text>
              <Balls items={line} kind="plain" size={34} gap={5} />
            </View>
          )} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button disabled={isSaved || closed} onPress={() => saveLines(next, made.lines)}
            label={isSaved ? t(`Saved for draw #${next}`, `第${next}回用に保存済み`) : t(`Save for draw #${next}`, `第${next}回用に保存`)} />
          <Button label={t('Make new lines', '新しく作る')} onPress={() => renew(made.count)} />
        </View>
        {closed && !isSaved ? <Meta>{t(`Draw #${next} is closed. You can save again after its result.`, `第${next}回は締め切りました。結果の反映後に、また保存できます。`)}</Meta> : null}
      </Card>
      <P muted>
        {four < 0.01
          ? t(`Tested on draws ${TESTED[0]}–${TESTED[1]}: sets of ${made.count} use every number, so each win paid about the same as average. Only the spread helps here.`,
            `第${TESTED[0]}〜${TESTED[1]}回での検証：${made.count}口ではすべての数字を使うため、当せん1口あたりの金額は平均とほぼ同じでした。効果があるのは重なりを減らすことだけです。`)
          : t(`Tested on draws ${TESTED[0]}–${TESTED[1]}: sets of ${made.count} made this way paid ${pct(four)} more per 4-match win and ${pct(five)} more per 5-match win than average. They did not win more often because of it.`,
            `第${TESTED[0]}〜${TESTED[1]}回での検証：この方法の${made.count}口は、当せん1口あたりの金額が平均より4個一致で${pct(four)}、5個一致で${pct(five)}多くなりました。数字の人気によって当たりやすくなるわけではありません。`)}
      </P>

      <SavedLines />
      <ProCard />

      <H2>{t('Which numbers people pick', '数字の人気')}</H2>
      <P muted>
        {t(`Prizes are shared. This is how the number of winners changed when each number was drawn (draws ${LEARNED[0]}–${LEARNED[1]}). Green means fewer winners, so each one was paid more.`,
          `賞金は当せん者で分け合います。各数字が出た回に当せん口数がどう変わったかを示します（第${LEARNED[0]}〜${LEARNED[1]}回）。緑は当せん口数が少なく、1口あたりの金額が多かった数字です。`)}
      </P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
        {POPULARITY.map((v, i) => {
          const change = Math.round((Math.exp(v) - 1) * 100);
          const text = `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)}%`;
          const heat = 0.06 + (Math.abs(v) / MOST) * 0.44;
          return (
            <View key={i} accessible accessibilityLabel={t(`Number ${i + 1}: ${text} winners`, `${i + 1}：当せん口数 ${text}`)}
              style={{ width: '12.6%', aspectRatio: 0.82, borderRadius: 8, padding: 3, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border,
                backgroundColor: v < 0 ? `rgba(105,228,185,${heat})` : `rgba(255,154,154,${heat})` }}>
              <Text style={{ color: C.text, fontWeight: '800', fontSize: 15, ...mono }}>{String(i + 1).padStart(2, '0')}</Text>
              <Text style={{ color: C.text, fontSize: 10, ...mono }}>{text}</Text>
            </View>
          );
        })}
      </View>

      <H2>{t('Average return', '平均でいくら戻るか')}</H2>
      <P muted>{t('For every ¥100 spent, by the size of the carryover (jackpot money left from earlier draws).', 'キャリーオーバーの金額別に、100円あたり平均でいくら戻るかの目安です。')}</P>
      <Card>
        {meter.map((m) => {
          const back = averageReturn(m.v) * 100;
          return (
            <View key={m.v} style={{ gap: 5 }} accessible accessibilityLabel={`${m.label}: ${yen(back)}`}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: m.now ? C.green : C.text, fontWeight: m.now ? '800' : '400', fontSize: 14 }}>
                  {m.label}{m.now ? t(` · draw #${data.next.draw}`, ` · 第${data.next.draw}回`) : ''}
                </Text>
                <Text style={{ color: m.now ? C.green : C.text, fontWeight: '700', fontSize: 14, ...mono }}>{yen(back)}</Text>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: C.surface }}>
                <View style={{ height: 8, borderRadius: 4, width: `${back}%`, backgroundColor: m.now ? C.greenFill : C.control }} />
              </View>
            </View>
          );
        })}
        <Meta>{t('A full bar would be ¥100: getting your money back.', '右端まで届くと100円（元が取れる）です。')}</Meta>
      </Card>
      <P muted>
        {t('A bigger carryover helps, but every case loses money on average. Much of the return is the jackpot, which almost nobody wins. These are estimates; ticket sales for the next draw are not known in advance.',
          'キャリーオーバーが大きいほど有利ですが、どの場合も平均では損になります。戻る金額の多くは、ほとんどの人が当たらない1等の分です。次回の売上は事前にわからないため、すべて推定です。')}
      </P>
    </Screen>
  );
}
