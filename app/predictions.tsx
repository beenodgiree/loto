import { Text, View } from 'react-native';
import { Notice } from '../src/components/Notice';
import { Balls, Card, Freshness, H2, Meta, More, P, Row, Screen, Tag } from '../src/components/ui';
import { FAIR_MEAN, useData } from '../src/data/store';
import type { Prediction, Score } from '../src/data/types';
import { jst, useLang } from '../src/i18n';
import { groupLabel, statusLabel } from '../src/labels';
import { C } from '../src/theme';

export default function Predictions() {
  const { data } = useData();
  const { t, lang } = useLang();
  const next = data.next;
  const [ln, , mains, bonus] = data.draws[data.draws.length - 1];
  const name = (p: { name: string; nameJa?: string }) => (lang === 'ja' ? p.nameJa || p.name : p.name);

  // Several methods can register the same 7 numbers; show each line once with all its methods.
  const groups = new Map<string, Prediction[]>();
  for (const p of next.predictions) groups.set(p.line.join('-'), [...(groups.get(p.line.join('-')) ?? []), p]);

  const scores = [...data.latestScores].sort((a, b) => b.matches - a.matches);
  const best = scores[0]?.matches ?? 0;
  const avg = scores.length ? scores.reduce((s, x) => s + x.matches, 0) / scores.length : 0;

  return (
    <Screen title={t('Experimental predictions', '実験的な予測')}
      intro={t('Lines locked before each draw’s cutoff, then scored against the official result. Research records, not winning numbers.',
        '各回の締め切り前に登録し、公式結果と照合した予測です。研究の記録であり、当せん番号ではありません。')}>
      <Freshness />
      <Notice />

      <H2>{t(`Locked for draw #${next.draw}`, `第${next.draw}回の登録済み予測`)}</H2>
      {next.predictions.length ? (
        <>
          {next.cutoff ? <Meta>{t('Cutoff', '締め切り')} · {jst(next.cutoff)}</Meta> : null}
          <More
            items={[...groups.values()]}
            initial={5}
            moreLabel={(r) => t(`Show ${r} more lines`, `さらに${r}本を表示`)}
            render={(ps: Prediction[]) => (
              <Card key={ps[0].line.join('-')} accent="amber">
                <Tag kind="experimental">{t('EXPERIMENTAL · NOT A WINNING NUMBER', '実験的予測 · 当せん番号ではありません')}</Tag>
                <Balls items={ps[0].line} kind="predicted" size={38} />
                {ps.map((p) => (
                  <View key={p.name}>
                    <Text style={{ color: C.text, fontWeight: '700' }}>{name(p)}</Text>
                    <Meta>
                      {t('Locked', '登録')} {jst(p.registered)}{' '}
                      {p.lockedBeforeCutoff ? t('· before cutoff ✓', '· 締め切り前 ✓') : t('· AFTER cutoff — not counted', '· 締め切り後（対象外）')}
                    </Meta>
                  </View>
                ))}
              </Card>
            )}
          />
        </>
      ) : (
        <Card>
          <Tag kind="info">{t('NOT PUBLISHED YET', '未公開')}</Tag>
          <P muted>{t(`Lines for draw #${next.draw} appear here automatically once the research system locks them, before the Friday 18:00 JST cutoff. Nothing is shown until then, so nothing can be changed after the draw.`,
            `第${next.draw}回の予測は、研究システムが金曜18:00の締め切り前に登録すると自動で表示されます。それまでは何も表示しないため、抽せん後に変更されることはありません。`)}</P>
        </Card>
      )}

      {scores.length ? (
        <>
          <H2>{t(`How the locked lines did · #${ln}`, `第${ln}回の予測の結果`)}</H2>
          <Card accent="green">
            <Tag kind="official">{t(`OFFICIAL RESULT #${ln}`, `公式結果 第${ln}回`)}</Tag>
            <Balls items={mains} kind="official" size={34} />
            <Meta>{t('Bonus', 'ボーナス')} {bonus.map((b) => String(b).padStart(2, '0')).join(' ')}</Meta>
            <Row label={t('Best line', '最高一致')} value={`${best}/7`} />
            <Row label={t('Average matches', '平均一致数')} value={`${avg.toFixed(2)} (${t('random', 'ランダム')} ${FAIR_MEAN.toFixed(2)})`} />
          </Card>
          <P muted>{t('Green dashed = drawn. Amber dashed = not drawn.', '緑の点線＝当せん、オレンジの点線＝外れ。')}</P>
          <More
            items={scores}
            initial={5}
            moreLabel={(r) => t(`Show ${r} more`, `さらに${r}本を表示`)}
            render={(s: Score) => (
              <Card key={s.group + s.name}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ color: C.text, fontWeight: '700', flex: 1 }}>{name(s)}</Text>
                  <Text style={{ color: s.matches >= 4 ? C.green : C.muted, fontWeight: '800' }}>{s.matches}/7</Text>
                </View>
                <Meta>{groupLabel(s.group, lang)} · {statusLabel(s.status, lang)}</Meta>
                <Balls items={s.line} kind={(n) => (mains.includes(n) ? 'predictedHit' : 'predicted')} size={32} />
              </Card>
            )}
          />
        </>
      ) : null}
    </Screen>
  );
}
