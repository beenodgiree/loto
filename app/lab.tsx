import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Notice } from '../src/components/Notice';
import { Balls, Button, Card, Chip, Freshness, H2, Meta, P, Row, Screen, Tag } from '../src/components/ui';
import { useData } from '../src/data/store';
import { useLang } from '../src/i18n';
import { C, mono } from '../src/theme';

/** Percent that never shows a misleading 0.0% for a small, non-zero value. */
function pct(v: number): string {
  if (v === 0) return '0%';
  if (v < 0.001) return '<0.1%';
  return (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%';
}
const sorted = (a: number[]) => [...a].sort((x, y) => x - y);

export default function ReverseLab() {
  const { data } = useData();
  const { t } = useLang();
  const params = useLocalSearchParams<{ draw?: string }>();
  const rev = data.reverse;
  const [stage, setStage] = useState(5);
  const mainsByDraw = useMemo(() => new Map(data.draws.map((d) => [d[0], d[2]])), [data.draws]);

  // Across the archive: did all seven winners stay in the pool after excluding the first k?
  const archive = useMemo(() => rev.stages.map((k) => {
    let lab = 0, fair = 0, fairN = 0;
    for (const [d, , order, fairOrder] of rev.draws) {
      const m = mainsByDraw.get(d);
      if (!m) continue;
      if (!order.slice(0, k).some((n) => m.includes(n))) lab++;
      if (fairOrder.length) {
        fairN++;
        if (!fairOrder.slice(0, k).some((n) => m.includes(n))) fair++;
      }
    }
    return { k, lab, fair, fairN, theory: rev.fairStages[String(k)] };
  }), [rev, mainsByDraw]);
  const total = rev.draws.length;

  const lastDraw = rev.draws[rev.draws.length - 1][0];
  const firstDraw = rev.draws[0][0];
  const [pick, setPick] = useState(lastDraw);
  const [typed, setTyped] = useState(String(lastDraw));
  const go = (d: number) => {
    const v = Math.min(lastDraw, Math.max(firstDraw, d));
    setPick(v);
    setTyped(String(v));
  };
  useEffect(() => {
    const d = Number(params.draw);
    if (d) go(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.draw]);

  const row = rev.draws.find((r) => r[0] === pick) ?? rev.draws[rev.draws.length - 1];
  const actual = mainsByDraw.get(row[0]) ?? [];
  const excluded = sorted(row[2].slice(0, stage));
  const wrong = excluded.filter((n) => actual.includes(n));
  const up = rev.upcoming;

  return (
    <Screen title={t('Reverse Prediction Lab', '逆予測ラボ')}
      intro={t('Instead of picking winners, the lab ranks the numbers most likely to be absent and tests whether leaving them out keeps all seven winners.',
        '当せん番号を当てるのではなく、出にくい数字を順位づけし、それを除外しても本数字7個がすべて残るかを検証します。')}>
      <Freshness />
      <Notice />

      <H2>{t('How many to leave out', '除外する数')}</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {rev.stages.map((k) => <Chip key={k} label={String(k)} on={stage === k} onPress={() => setStage(k)} />)}
      </View>

      {up ? (
        <Card accent="amber">
          <Tag kind="simulated">{t(`SIMULATED · DRAW #${up.draw}`, `シミュレーション · 第${up.draw}回`)}</Tag>
          <Text style={{ color: C.text, fontSize: 18, fontWeight: '700' }}>
            {t(`${stage} numbers to leave out · keep ${37 - stage}`, `除外する${stage}個 · 残り${37 - stage}個`)}
          </Text>
          <Balls items={sorted(up.order.slice(0, stage))} kind="excluded" size={36} />
          <Meta>{t(`Ranked using results through #${up.through}`, `第${up.through}回までの結果で順位づけ`)}</Meta>
          <P muted>
            {t(`Any of these could still be drawn. By pure chance, all seven winners avoid ${stage} left-out numbers ${pct(rev.fairStages[String(stage)])} of the time.`,
              `これらの数字が出る可能性もあります。偶然だけでも、${stage}個を除外して本数字7個がすべて残る確率は${pct(rev.fairStages[String(stage)])}です。`)}
          </P>
        </Card>
      ) : (
        <Card>
          <Tag kind="info">{t(`RANKING FOR #${data.next.draw} NOT PUBLISHED YET`, `第${data.next.draw}回の順位はまだ公開されていません`)}</Tag>
          <P muted>{t('The research system publishes the next ranking after it has checked the latest result. It appears here automatically.',
            '研究システムは最新の結果を確認した後に次回の順位を公開します。公開後、ここに自動で表示されます。')}</P>
        </Card>
      )}

      <H2>{t('Across every past draw', '過去すべての回での成績')}</H2>
      <P muted>
        {t(`A stage succeeds when none of the seven winners were left out. Each draw was ranked using only earlier results (${total} draws). "Random" is a seeded random ranking recorded alongside; "Chance" is the exact probability.`,
          `除外した数字に本数字が1つも含まれなければ成功です。各回はそれ以前の結果だけで順位づけしています（${total}回）。「ランダム」は同時に記録した乱数の順位、「理論値」は正確な確率です。`)}
      </P>
      <Card>
        <View style={{ flexDirection: 'row' }}>
          <Text style={[th, { flex: 0.8 }]}>{t('Out', '除外')}</Text>
          <Text style={th}>{t('Lab', 'ラボ')}</Text>
          <Text style={th}>{t('Random', 'ランダム')}</Text>
          <Text style={[th, { flex: 0.8 }]}>{t('Chance', '理論値')}</Text>
        </View>
        {archive.map((a) => (
          <View key={a.k} style={{ flexDirection: 'row', paddingVertical: 6, backgroundColor: a.k === stage ? C.surface : undefined, borderRadius: 6 }}
            accessible accessibilityLabel={t(`Leave out ${a.k}: lab ${a.lab} of ${total}, random ${a.fair} of ${a.fairN}, chance ${pct(a.theory)}`,
              `${a.k}個除外：ラボ ${total}回中${a.lab}回、ランダム ${a.fairN}回中${a.fair}回、理論値 ${pct(a.theory)}`)}>
            <Text style={[td, { flex: 0.8 }]}>{a.k}</Text>
            <Text style={td}>{pct(a.lab / total)} <Text style={small}>{a.lab}/{total}</Text></Text>
            <Text style={td}>{a.fairN ? pct(a.fair / a.fairN) : '–'} <Text style={small}>{a.fairN ? `${a.fair}/${a.fairN}` : ''}</Text></Text>
            <Text style={[td, { flex: 0.8 }]}>{pct(a.theory)}</Text>
          </View>
        ))}
      </Card>

      <H2>{t('Check a past draw', '過去の回を確認')}</H2>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Button label="‹" a11y={t('Previous draw', '前の回')} onPress={() => go(pick - 1)} />
        <TextInput
          value={typed}
          onChangeText={(v) => { setTyped(v); const n = parseInt(v, 10); if (n >= firstDraw && n <= lastDraw) setPick(n); }}
          keyboardType="number-pad"
          returnKeyType="done"
          accessibilityLabel={t('Draw number', '抽せん回')}
          style={{ flex: 1, color: C.text, borderColor: C.control, borderWidth: 1, borderRadius: 10, padding: 11, textAlign: 'center', backgroundColor: C.panel, fontSize: 16 }}
        />
        <Button label="›" a11y={t('Next draw', '次の回')} onPress={() => go(pick + 1)} />
      </View>
      <Card>
        <Meta>{t(`Draw #${row[0]} · ranked with results through #${row[1]}`, `第${row[0]}回 · 第${row[1]}回までの結果で順位づけ`)}</Meta>
        <Tag kind="official">{t('OFFICIAL RESULT', '公式結果')}</Tag>
        <Balls items={actual} kind="official" size={32} />
        <Tag kind="simulated">{t(`LEFT OUT BY THE LAB (${stage})`, `ラボが除外（${stage}個）`)}</Tag>
        <Balls items={excluded} kind={(n) => (actual.includes(n) ? 'excludedWrong' : 'excluded')} size={32} />
        <Row label={t('Correctly left out', '正しく除外')} value={`${stage - wrong.length}/${stage}`} />
        <Row label={t('Winners left out by mistake', '誤って除外した本数字')} value={wrong.length ? wrong.join(', ') : '0'} strong={!wrong.length} />
        <Text style={{ color: wrong.length ? C.red : C.green, fontWeight: '700' }}>
          {wrong.length ? t('Not all seven winners survived this stage.', 'この段階では7個すべては残りませんでした。')
            : t('All seven winners stayed in the pool.', '本数字7個がすべて残りました。')}
        </Text>
      </Card>
      <Meta>{t('Model', 'モデル')} · {rev.model}</Meta>
    </Screen>
  );
}

const th = { flex: 1, color: C.muted, fontSize: 12, fontWeight: '700' as const };
const td = { flex: 1, color: C.text, fontSize: 14, ...mono };
const small = { color: C.muted, fontSize: 10 };
