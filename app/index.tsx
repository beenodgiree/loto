import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Balls, Button, Card, Chip, Freshness, H2, Meta, P, Row, Screen, Tag, styles } from '../src/components/ui';
import { numberStats, useData } from '../src/data/store';
import type { Draw } from '../src/data/types';
import { jst, useLang } from '../src/i18n';
import { check, useSaved } from '../src/saved';
import { C, mono } from '../src/theme';

const yen = (v: number | null) => (v == null ? null : '¥' + v.toLocaleString('en-US'));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export default function Results() {
  const { data } = useData();
  const { t } = useLang();
  const latest = data.draws[data.draws.length - 1];
  const [n, date, mains, bonus] = latest;
  const cloud = new Set((data.cloudResults ?? []).map((c) => c.draw));
  const labDraws = useMemo(() => new Set(data.reverse.draws.map((r) => r[0])), [data.reverse.draws]);

  const [query, setQuery] = useState('');
  const [year, setYear] = useState<string | null>(null);
  const [num, setNum] = useState<number | null>(null);
  const [shown, setShown] = useState(20);
  const [open, setOpen] = useState<number | null>(null);
  const years = useMemo(() => [...new Set(data.draws.map((d) => d[1].slice(0, 4)))].reverse(), [data.draws]);
  const stats = useMemo(() => numberStats(data.draws), [data.draws]);
  const maxCount = Math.max(...stats.map((s) => s.count));
  const minCount = Math.min(...stats.map((s) => s.count));

  const filtered = useMemo(() => {
    const q = query.trim();
    return [...data.draws].reverse().filter(([d, day, m]) =>
      (!year || day.startsWith(year)) &&
      (!num || m.includes(num)) &&
      (!q || String(d) === q || day.includes(q) || (/^\d{1,2}$/.test(q) && m.includes(Number(q)))));
  }, [data.draws, query, year, num]);
  const filtering = !!(query.trim() || year || num);
  const list = filtered.slice(0, shown);

  const mine = useSaved(data).filter((s) => s.draw === n).map((s) => check(s, data)!);
  const myLines = mine.reduce((a, c) => a + c.lines.length, 0);
  const myWins = mine.reduce((a, c) => a + c.won, 0);

  const now = Date.now();
  const cutoff = data.next.cutoff ? new Date(data.next.cutoff).getTime() : null;

  return (
    <Screen title={t('LOTO 7 results', 'ロト7 抽せん結果')}>
      <Freshness />
      <Card accent="green">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Tag kind="official">{t('OFFICIAL RESULT', '公式結果')}</Tag>
          <Tag kind="info">{cloud.has(n) ? t('CROSS-CHECKED · 2 PUBLIC SOURCES', '2つの公開情報源で照合済み') : t('VERIFIED BY RESEARCH SYSTEM', '研究システムで検証済み')}</Tag>
        </View>
        <Text style={{ color: C.text, fontSize: 26, fontWeight: '800' }} accessibilityRole="header">
          {t(`Draw #${n}`, `第${n}回`)} <Text style={{ color: C.muted, fontSize: 16, fontWeight: '400' }}>{date}</Text>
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

      {mine.length ? (
        <Card accent={myWins ? 'green' : undefined}>
          <H2>{t('Your saved lines', '保存した組み合わせ')}</H2>
          <Row label={t('Best line', '最も多く一致した口')} value={t(`${Math.max(...mine.map((c) => c.best))} of 7`, `7個中${Math.max(...mine.map((c) => c.best))}個`)} />
          <Row label={t('Lines with a prize', '当せんした口数')} value={`${myWins} / ${myLines}`} strong={myWins > 0} />
          <Button label={t('See your lines', '組み合わせを見る')} onPress={() => router.navigate('/smart')} />
        </Card>
      ) : null}

      <Card>
        <H2>{t(`Next draw · #${data.next.draw}`, `次回 · 第${data.next.draw}回`)}</H2>
        {!cutoff ? (
          <>
            <Tag kind="info">{t('FORECASTS NOT PUBLISHED YET', '予測はまだ公開されていません')}</Tag>
            <P muted>{t('Experimental lines are locked before the 18:00 JST cutoff on the draw day. They appear here automatically.',
              '実験的な予測は抽せん日18:00の締め切り前に登録されます。登録後、ここに自動で表示されます。')}</P>
          </>
        ) : now > cutoff ? (
          <>
            <Tag kind="info">{t('AWAITING VERIFIED RESULT', '検証済み結果を待っています')}</Tag>
            <P muted>{t(`Drawn on ${jst(data.next.cutoff!, false)}. The result appears here automatically once two public sources agree.`,
              `${jst(data.next.cutoff!, false)}に抽せん。2つの公開情報源が一致すると自動で表示されます。`)}</P>
          </>
        ) : (
          <>
            <Tag kind="experimental">{t(`${data.next.predictions.length} LINES LOCKED`, `${data.next.predictions.length}本の予測を登録済み`)}</Tag>
            <P muted>{t(`Prediction lock: ${jst(data.next.cutoff!)}. Draw broadcast from 18:45 JST.`, `予測の締め切り：${jst(data.next.cutoff!)}。抽せん放送は18:45から。`)}</P>
            <Button label={t('See the locked lines', '登録済みの予測を見る')} onPress={() => router.navigate('/predictions')} />
          </>
        )}
      </Card>

      <H2>{t('How often each number came up', '数字ごとの出現回数')}</H2>
      <P muted>{t(`Main numbers across ${data.draws.length} draws. A fair draw expects about ${Math.round((data.draws.length * 7) / 37)} each. Tap a number to see its draws.`,
        `${data.draws.length}回の本数字。偏りがなければ各数字およそ${Math.round((data.draws.length * 7) / 37)}回です。数字をタップすると該当回を表示します。`)}</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
        {stats.map((s) => {
          const heat = (s.count - minCount) / Math.max(1, maxCount - minCount);
          const on = num === s.n;
          return (
            <Pressable
              key={s.n}
              onPress={() => { setNum(on ? null : s.n); setShown(20); }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t(`Number ${s.n}: ${s.count} times, last seen ${s.ago ?? '-'} draws ago`, `${s.n}：${s.count}回、最後は${s.ago ?? '-'}回前`)}
              style={{ width: '12.6%', aspectRatio: 0.82, borderRadius: 8, padding: 3, alignItems: 'center', justifyContent: 'center',
                backgroundColor: on ? C.greenFill : `rgba(105,228,185,${0.08 + heat * 0.42})`, borderWidth: 1, borderColor: on ? C.greenFill : C.border }}
            >
              <Text style={{ color: on ? C.greenInk : C.text, fontWeight: '800', fontSize: 15, ...mono }}>{String(s.n).padStart(2, '0')}</Text>
              <Text style={{ color: on ? C.greenInk : C.muted, fontSize: 10, ...mono }}>{s.count}</Text>
            </Pressable>
          );
        })}
      </View>

      <H2>{t('Archive', '過去の結果')}</H2>
      <TextInput
        value={query}
        onChangeText={(v) => { setQuery(v); setShown(20); }}
        placeholder={t('Draw no., date or number', '回・日付・数字')}
        placeholderTextColor={C.muted}
        clearButtonMode="while-editing"
        style={{ color: C.text, borderColor: C.control, borderWidth: 1, borderRadius: 10, padding: 12, backgroundColor: C.panel, fontSize: 16 }}
        accessibilityLabel={t('Search the archive', '過去の結果を検索')}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label={t('All years', '全期間')} on={!year} onPress={() => setYear(null)} />
        {years.map((y) => <Chip key={y} label={y} on={year === y} onPress={() => { setYear(year === y ? null : y); setShown(20); }} />)}
      </ScrollView>
      {filtering ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Meta>{t(`${filtered.length} draws${num ? ` with ${num}` : ''}`, `${filtered.length}回${num ? `（${num}を含む）` : ''}`)}</Meta>
          <Pressable onPress={() => { setQuery(''); setYear(null); setNum(null); }} accessibilityRole="button" hitSlop={10}>
            <Text style={{ color: C.green, fontWeight: '700' }}>{t('Clear filters', '絞り込みを解除')}</Text>
          </Pressable>
        </View>
      ) : null}
      {list.map((d) => (
        <DrawRow key={d[0]} d={d} open={open === d[0]} onToggle={() => setOpen(open === d[0] ? null : d[0])}
          highlight={num} cloud={cloud.has(d[0])} inLab={labDraws.has(d[0])} />
      ))}
      {shown < filtered.length ? <Button label={t('Show 40 more', 'さらに40回表示')} onPress={() => setShown(shown + 40)} /> : null}
      {filtering && !filtered.length ? <P muted>{t('No matching draws.', '該当する回はありません。')}</P> : null}
    </Screen>
  );
}

function DrawRow({ d, open, onToggle, highlight, cloud, inLab }: { d: Draw; open: boolean; onToggle: () => void; highlight: number | null; cloud: boolean; inLab: boolean }) {
  const { t } = useLang();
  const [n, day, m, b] = d;
  const odd = m.filter((x) => x % 2).length;
  return (
    <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}
      accessibilityHint={t('Shows draw details', '詳細を表示')} style={[styles.card, { paddingVertical: 12 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: C.text, fontWeight: '700' }}>{t(`#${n}`, `第${n}回`)}</Text>
        <Meta>{day} {open ? '▲' : '▼'}</Meta>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Balls items={m} kind={(x) => (highlight && x !== highlight ? 'plain' : 'official')} size={27} gap={4} />
        <Text style={{ color: C.muted, fontSize: 12 }}>+</Text>
        <Balls items={b} kind="bonus" size={23} gap={4} />
      </View>
      {open ? (
        <View style={{ gap: 2 }}>
          <Row label={t('Sum of main numbers', '本数字の合計')} value={sum(m)} />
          <Row label={t('Odd / even', '奇数 / 偶数')} value={`${odd} / ${7 - odd}`} />
          <Row label={t('Low (1–18) / high (19–37)', '小（1〜18）/ 大（19〜37）')} value={`${m.filter((x) => x <= 18).length} / ${m.filter((x) => x > 18).length}`} />
          <Meta>{cloud ? t('Cross-checked from 2 public sources', '2つの公開情報源で照合済み') : t('Verified by the research system', '研究システムで検証済み')}</Meta>
          {inLab ? <Button label={t('Open in Reverse Lab', '逆予測ラボで見る')} onPress={() => router.navigate({ pathname: '/lab', params: { draw: String(n) } })} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}
