import { Text, View } from 'react-native';
import { Balls, Card, H2, Meta, P, Screen, Tag } from '../src/components/ui';
import { Notice } from '../src/components/Notice';
import { useData } from '../src/data/store';
import { jst, useLang } from '../src/i18n';
import { C } from '../src/theme';

export default function Predictions() {
  const { data } = useData();
  const { t, lang } = useLang();
  const next = data.next;
  const latest = data.draws[data.draws.length - 1];
  const [ln, , mains, bonus] = latest;
  const name = (p: { name: string; nameJa?: string }) => (lang === 'ja' ? p.nameJa || p.name : p.name);

  // Several methods can register the same 7 numbers; group them so each line is shown once.
  const groups = new Map<string, typeof next.predictions>();
  for (const p of next.predictions) {
    const key = p.line.join('-');
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }

  return (
    <Screen title={t('Experimental predictions', '実験的な予測')}
      intro={t('Simulated lines registered before each draw’s cutoff. They are research records, not winning numbers.',
        '各回の締め切り前に登録したシミュレーションの予測です。当せん番号ではありません。')}>
      <Notice />

      <H2>{t(`Locked for draw #${next.draw}`, `第${next.draw}回の登録済み予測`)}</H2>
      <Meta>{t('Cutoff', '締め切り')} · {jst(next.cutoff)}</Meta>
      {[...groups.values()].map((ps) => (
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
      ))}

      <H2>{t(`How the lines for draw #${ln} did`, `第${ln}回の予測の結果`)}</H2>
      <Card accent="green">
        <Tag kind="official">{t(`OFFICIAL RESULT #${ln}`, `公式結果 第${ln}回`)}</Tag>
        <Balls items={mains} kind="official" size={34} />
        <Meta>{t('Bonus', 'ボーナス')} {bonus.map((b) => String(b).padStart(2, '0')).join(' ')}</Meta>
      </Card>
      <P muted>
        {t('Green dashed numbers were drawn. Amber dashed numbers were not. A random line matches about 1.3 numbers on average.',
          '緑の点線は当せんした数字、オレンジの点線は外れた数字です。ランダムな予測でも平均約1.3個一致します。')}
      </P>
      {[...data.latestScores].sort((a, b) => b.matches - a.matches).map((s) => (
        <Card key={s.group + s.name}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ color: C.text, fontWeight: '700', flex: 1 }}>{name(s)}</Text>
            <Text style={{ color: s.matches >= 4 ? C.green : C.muted, fontWeight: '800' }}>{s.matches}/7</Text>
          </View>
          <Meta>{s.group} · {s.status}</Meta>
          <Balls items={s.line} kind={(n) => (mains.includes(n) ? 'predictedHit' : 'predicted')} size={32} />
        </Card>
      ))}
    </Screen>
  );
}
