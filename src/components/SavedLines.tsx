import { useState } from 'react';
import { Text, View } from 'react-native';
import { useData } from '../data/store';
import { useLang } from '../i18n';
import { usePro } from '../pro/store';
import { addTicket, check, removeLines, sameLines, SavedSet, useSaved, useTickets } from '../saved';
import { LINE_PRICE } from '../smart';
import { C, mono } from '../theme';
import { Balls, Button, Card, H2, More, P, Row, Tag } from './ui';

const yen = (v: number) => `¥${v.toLocaleString('en-US')}`;

/** Lines the person saved, with the result as soon as the draw is in the app. */
export function SavedLines() {
  const { data } = useData();
  const { t } = useLang();
  const saved = useSaved(data);
  return (
    <>
      <H2>{t('Saved lines', '保存した組み合わせ')}</H2>
      <P muted>
        {t('Saved lines are checked here automatically after the draw. They stay on this phone. Always confirm a win with your ticket and the official result.',
          '保存した組み合わせは、抽せん後にここで自動照合します。データはこの端末内だけに保存されます。当せんは必ず券面と公式発表で確認してください。')}
      </P>
      {saved.length ? <More items={saved} initial={3} moreLabel={(n) => t(`Show ${n} older`, `以前の${n}件を表示`)} render={(s: SavedSet) => <SavedCard key={s.id} set={s} />} />
        : <P muted>{t('Nothing saved yet.', 'まだ保存した組み合わせはありません。')}</P>}
    </>
  );
}

function SavedCard({ set }: { set: SavedSet }) {
  const { data } = useData();
  const { t } = useLang();
  const { pro } = usePro();
  const bought = useTickets(data).some((s) => s.draw === set.draw && sameLines(s.lines, set.lines));
  const [sure, setSure] = useState(false);
  const done = check(set, data);
  const lines = done?.lines ?? set.lines.map((line, i) => ({ no: i + 1, line, matches: 0, tier: 0 }));
  const mains = done?.draw[2] ?? [];
  const bonus = done?.draw[3] ?? [];
  return (
    <Card accent={done?.won ? 'green' : undefined}>
      <Tag kind={done ? 'official' : 'info'}>{done ? t('CHECKED', '照合済み') : t('WAITING FOR THE RESULT', '結果待ち')}</Tag>
      <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>{t(`Draw #${set.draw} · ${set.lines.length} lines`, `第${set.draw}回 · ${set.lines.length}口`)}</Text>
      {done ? (
        <>
          <Balls items={mains} kind="official" size={34} gap={5} />
          <Row label={t('Best line', '最も多く一致した口')} value={t(`${done.best} of 7`, `7個中${done.best}個`)} />
          <Row label={t('Lines with a prize', '当せんした口数')} value={`${done.won} / ${set.lines.length}`} strong={done.won > 0} />
          {done.paid != null ? <Row label={t('Prize money, if you bought these', '購入していた場合の当せん金')} value={yen(done.paid)} strong={done.paid > 0} /> : null}
          <Row label={t('Cost, if you bought these', '購入していた場合の費用')} value={yen(set.lines.length * LINE_PRICE)} />
        </>
      ) : null}
      <More items={lines} initial={3} moreLabel={(n) => t(`Show ${n} more lines`, `残り${n}口を表示`)}
        render={(l: (typeof lines)[number]) => (
          <View key={l.no} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: C.muted, width: 22, fontSize: 12, ...mono }}>{l.no}</Text>
              <Balls items={l.line} size={34} gap={5} kind={(n) => (mains.includes(n) ? 'official' : bonus.includes(n) ? 'bonus' : 'plain')} />
            </View>
            {done ? (
              <Text style={{ color: l.tier ? C.green : C.muted, fontSize: 13, fontWeight: l.tier ? '800' : '400', marginLeft: 30 }}>
                {t(`${l.matches} of 7`, `7個中${l.matches}個一致`)}{l.tier ? t(` · prize tier ${l.tier}`, ` · ${l.tier}等`) : ''}
              </Text>
            ) : null}
          </View>
        )} />
      {pro ? <Button label={bought ? t('In your tickets', 'くじに追加済み') : t('I bought these', 'これを購入した')} disabled={bought} onPress={() => addTicket(set.draw, set.lines)} /> : null}
      <Button label={sure ? t('Tap again to delete', 'もう一度押すと削除') : t('Delete', '削除')} onPress={() => (sure ? removeLines(set.id) : setSure(true))} />
    </Card>
  );
}
