import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { Balls, Button, Card, H2, Meta, More, P, Row, Screen, Tag } from '../src/components/ui';
import { useData } from '../src/data/store';
import { useLang } from '../src/i18n';
import { alertsAllowed, clearAlerts, planAlerts } from '../src/pro/alert';
import { buyPro, redeemPro, restorePro, retryPrice, usePro } from '../src/pro/store';
import { ALERT_KEY, alertText } from '../src/pro/text';
import { addTicket, check, removeTicket, SavedSet, setTicketWon, ticketWon, useTickets } from '../src/saved';
import { LINE_PRICE } from '../src/smart';
import { C, mono } from '../src/theme';

const yen = (v: number) => `${v < 0 ? '−' : ''}¥${Math.abs(v).toLocaleString('en-US')}`;
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function Pro() {
  const { pro } = usePro();
  return pro ? <Tools /> : <Offer />;
}

function Offer() {
  const { t } = useLang();
  const { price, busy } = usePro();
  const items = [
    [t('No ads', '広告なし'), t('The banner ad is gone from every page.', 'すべてのページからバナー広告が消えます。')],
    [t('Check your own tickets', '自分のくじを照合'), t('Type in the numbers you bought. The app checks them after the draw.', '購入した数字を入力すると、抽せん後にアプリが照合します。')],
    [t('Money record', 'お金の記録'), t('See how much you spent, how much you won, and the difference.', '使った金額、当せん金、その差がわかります。')],
    [t('Draw-night alert', '抽せん日のお知らせ'), t('Your phone reminds you at 21:45 Japan time, when the result is normally in.', '結果がそろう目安の21:45（日本時間）に端末でお知らせします。')],
  ];
  return (
    <Screen title="Loto Intelligence Pro" intro={t('Four extra tools for people who buy LOTO 7 tickets. Pay once. It is not a subscription.', 'ロト7を購入する方のための4つの追加機能です。支払いは1回だけで、定期購読ではありません。')}>
      <Card accent="green">
        {items.map(([title, text]) => (
          <View key={title} style={{ gap: 2 }}>
            <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{title}</Text>
            <P muted>{text}</P>
          </View>
        ))}
      </Card>
      <View style={{ backgroundColor: C.amberBg, borderRadius: 12, padding: 12, gap: 4 }}>
        <Text style={{ color: C.amber, fontWeight: '800' }}>{t('Pro does not improve your chance of winning', 'Proで当せん確率は上がりません')}</Text>
        <Text style={{ color: C.text, lineHeight: 20 }}>
          {t('Results, predictions, Smart Lines and saved lines stay free for everyone.', '抽せん結果、予測、賢い買い方、組み合わせの保存は、これからも無料で使えます。')}
        </Text>
      </View>
      {price ? (
        <Pressable onPress={buyPro} disabled={busy} accessibilityRole="button"
          style={({ pressed }) => ({ backgroundColor: C.greenFill, borderRadius: 12, padding: 16, alignItems: 'center', opacity: pressed || busy ? 0.6 : 1 })}>
          <Text style={{ color: C.greenInk, fontSize: 17, fontWeight: '800' }}>{busy ? t('Please wait…', 'お待ちください…') : t(`Buy Pro · ${price}`, `Proを購入 · ${price}`)}</Text>
        </Pressable>
      ) : (
        <Card>
          <P muted>{t('The price could not be loaded from the App Store.', 'App Storeから価格を読み込めませんでした。')}</P>
          <Button label={t('Try again', 'もう一度試す')} onPress={retryPrice} disabled={busy} />
        </Card>
      )}
      <Account />
    </Screen>
  );
}

/** Restore and code buttons, with what happened. Apple requires a restore button. */
function Account() {
  const { t } = useLang();
  const { busy, note } = usePro();
  const text = {
    pending: t('Waiting for approval. Pro opens by itself once the purchase is approved.', '承認待ちです。購入が承認されると自動でProになります。'),
    failed: t('That did not work. You can try again.', 'うまくいきませんでした。もう一度お試しください。'),
    nothing: t('No Pro purchase was found for this Apple Account.', 'このApple AccountではProの購入が見つかりませんでした。'),
    restored: t('Pro is restored.', 'Proを復元しました。'),
    unreachable: t('The App Store could not be reached. Check your connection and try again.', 'App Storeに接続できません。通信環境を確認して、もう一度お試しください。'),
  };
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button label={t('Restore purchase', '購入を復元')} onPress={restorePro} disabled={busy} />
        <Button label={t('Enter a code', 'コードを入力')} onPress={redeemPro} disabled={busy} />
      </View>
      {note ? <P style={{ color: note === 'restored' ? C.green : C.amber }}>{text[note]}</P> : null}
      <Text style={{ color: C.green }} accessibilityRole="link" onPress={() => Linking.openURL('https://beenodgiree.github.io/loto/privacy.html')}>
        {t('Privacy Policy', 'プライバシーポリシー')}
      </Text>
      <Text style={{ color: C.green }} accessibilityRole="link" onPress={() => Linking.openURL('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/')}>
        {t('Terms of Use', '利用規約')}
      </Text>
    </>
  );
}

function Tools() {
  const { data } = useData();
  const { t } = useLang();
  const tickets = useTickets(data);
  const rows = tickets.map((s) => {
    const done = check(s, data);
    return { spent: s.lines.length * LINE_PRICE, waiting: !done, won: ticketWon(s, done) };
  });
  const spent = rows.reduce((a, r) => a + r.spent, 0);
  const won = rows.reduce((a, r) => a + (r.won ?? 0), 0);
  const waiting = rows.filter((r) => r.waiting).length;
  const unknown = rows.filter((r) => !r.waiting && r.won == null).length;
  return (
    <Screen title={t('Your tickets', 'あなたのくじ')}
      intro={t('Loto Intelligence Pro is on. Everything here stays on this phone.', 'Loto Intelligence Proは有効です。ここの記録はこの端末内だけに保存されます。')}>
      <H2>{t('Money record', 'お金の記録')}</H2>
      <Card>
        <Row label={t(`Spent (${count(tickets.length, 'ticket')})`, `使った金額（${tickets.length}枚）`)} value={yen(spent)} />
        <Row label={t('Won', '当せん金')} value={yen(won)} strong={won > 0} />
        <Row label={t('Difference', '差額')} value={<Text style={{ color: won - spent < 0 ? C.red : C.green, fontWeight: '700' }}>{yen(won - spent)}</Text>} />
        {waiting ? <Meta>{t(`Includes the cost of ${waiting} waiting for a result.`, `結果待ち${waiting}枚の費用を含みます。`)}</Meta> : null}
        {unknown ? <Text style={{ color: C.amber, fontSize: 13 }}>{t(`${unknown} won a prize, but the amount is missing. Type it in below.`, `当せん金額が不明なくじが${unknown}枚あります。下で入力してください。`)}</Text> : null}
      </Card>
      <P muted>{t('Only spend what you can afford to lose.', '失っても困らない金額の範囲で楽しんでください。')}</P>

      <AddTicket />

      <H2>{t('Tickets', 'くじの一覧')}</H2>
      <P muted>{t('Tickets are checked here automatically after the draw. Always confirm a win with your ticket and the official result.', '抽せん後にここで自動照合します。当せんは必ず券面と公式発表で確認してください。')}</P>
      {tickets.length ? <More items={tickets} initial={5} moreLabel={(n) => t(`Show ${n} older`, `以前の${n}件を表示`)} render={(s: SavedSet) => <Ticket key={s.id} set={s} />} />
        : <P muted>{t('No tickets yet.', 'まだくじがありません。')}</P>}

      <DrawAlert />
      <Account />
    </Screen>
  );
}

function AddTicket() {
  const { data } = useData();
  const { t } = useLang();
  const next = data.next.draw;
  const [draw, setDraw] = useState(next);
  const [lines, setLines] = useState<number[][]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  // A new result moves the form on, unless the person is in the middle of a ticket.
  useEffect(() => { if (!lines.length && !picked.length) setDraw(next); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [next]);
  const tap = (n: number) => {
    const now = picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n];
    if (now.length < 7) return setPicked(now);
    setLines([...lines, now.sort((a, b) => a - b)]);
    setPicked([]);
  };
  const step = (label: string, a11y: string, to: number, off: boolean) => (
    <Button label={label} a11y={a11y} onPress={() => setDraw(to)} disabled={off} />
  );
  return (
    <>
      <H2>{t('Add a ticket', 'くじを追加')}</H2>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {step('‹', t('Earlier draw', '前の回'), draw - 1, draw <= 1)}
          <Text style={{ color: C.text, fontSize: 17, fontWeight: '800' }}>{t(`Draw #${draw}`, `第${draw}回`)}</Text>
          {step('›', t('Later draw', '次の回'), draw + 1, draw >= next + 10)}
        </View>
        <P muted>{t(`Tap 7 numbers for line ${lines.length + 1}. ${7 - picked.length} to go.`, `${lines.length + 1}口目の数字を7個タップしてください。あと${7 - picked.length}個。`)}</P>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
          {Array.from({ length: 37 }, (_, i) => i + 1).map((n) => {
            const on = picked.includes(n);
            return (
              <Pressable key={n} onPress={() => tap(n)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t(`Pick ${n}`, `${n}を選ぶ`)}
                style={{ width: '12.6%', aspectRatio: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? C.greenFill : C.control, backgroundColor: on ? C.greenFill : C.surface }}>
                <Text style={{ color: on ? C.greenInk : C.text, fontWeight: '800', fontSize: 15, ...mono }}>{String(n).padStart(2, '0')}</Text>
              </Pressable>
            );
          })}
        </View>
        {lines.map((line, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Balls items={line} kind="plain" size={32} gap={4} />
            <Pressable onPress={() => setLines(lines.filter((_, k) => k !== i))} accessibilityRole="button" accessibilityLabel={t(`Remove line ${i + 1}`, `${i + 1}口目を消す`)} hitSlop={10}>
              <Text style={{ color: C.red, fontSize: 18, fontWeight: '800', paddingHorizontal: 6 }}>×</Text>
            </Pressable>
          </View>
        ))}
        {lines.length ? (
          <Button label={t(`Save ticket · ${count(lines.length, 'line')} · ${yen(lines.length * LINE_PRICE)}`, `保存 · ${lines.length}口 · ${yen(lines.length * LINE_PRICE)}`)}
            onPress={() => { addTicket(draw, lines); setLines([]); setPicked([]); }} />
        ) : null}
      </Card>
    </>
  );
}

function Ticket({ set }: { set: SavedSet }) {
  const { data } = useData();
  const { t } = useLang();
  const [sure, setSure] = useState(false);
  const [amount, setAmount] = useState(set.won == null ? '' : String(set.won));
  const done = check(set, data);
  const won = ticketWon(set, done);
  const ask = !!done && done.paid == null;
  const lines = done?.lines ?? set.lines.map((line, i) => ({ no: i + 1, line, matches: 0, tier: 0 }));
  const mains = done?.draw[2] ?? [];
  const bonus = done?.draw[3] ?? [];
  return (
    <Card accent={done?.won ? 'green' : undefined}>
      <Tag kind={done ? 'official' : 'info'}>{done ? t('CHECKED', '照合済み') : t('WAITING FOR THE RESULT', '結果待ち')}</Tag>
      <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>{t(`Draw #${set.draw} · ${count(set.lines.length, 'line')}`, `第${set.draw}回 · ${set.lines.length}口`)}</Text>
      <Row label={t('Cost', '費用')} value={yen(set.lines.length * LINE_PRICE)} />
      {done ? <Row label={t('Won', '当せん金')} value={won == null ? t('amount missing', '金額不明') : yen(won)} strong={!!won} /> : null}
      {ask ? (
        <View style={{ gap: 6 }}>
          <P muted>{t('This ticket has a prize, but the app does not have the amount for this draw. Type the total you won.', 'このくじは当せんしていますが、この回の金額はアプリにありません。受け取った合計額を入力してください。')}</P>
          <TextInput value={amount} keyboardType="number-pad" placeholder="¥" placeholderTextColor={C.muted} maxLength={13}
            onChangeText={(v) => { const digits = v.replace(/\D/g, ''); setAmount(digits); setTicketWon(set.id, digits ? Number(digits) : undefined); }}
            accessibilityLabel={t('Prize money won', '受け取った当せん金')}
            style={{ color: C.text, borderColor: C.control, borderWidth: 1, borderRadius: 10, padding: 12, backgroundColor: C.surface, fontSize: 16 }} />
        </View>
      ) : null}
      <More items={lines} initial={5} moreLabel={(n) => t(`Show ${n} more lines`, `残り${n}口を表示`)}
        render={(l: (typeof lines)[number]) => (
          <View key={l.no} style={{ gap: 4 }}>
            <Balls items={l.line} size={34} gap={5} kind={(n) => (mains.includes(n) ? 'official' : bonus.includes(n) ? 'bonus' : 'plain')} />
            {done ? (
              <Text style={{ color: l.tier ? C.green : C.muted, fontSize: 13, fontWeight: l.tier ? '800' : '400' }}>
                {t(`${l.matches} of 7`, `7個中${l.matches}個一致`)}{l.tier ? t(` · prize tier ${l.tier}`, ` · ${l.tier}等`) : ''}
              </Text>
            ) : null}
          </View>
        )} />
      <Button label={sure ? t('Tap again to delete', 'もう一度押すと削除') : t('Delete', '削除')} onPress={() => (sure ? removeTicket(set.id) : setSure(true))} />
    </Card>
  );
}

function DrawAlert() {
  const { t } = useLang();
  const [on, setOn] = useState(false);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => { AsyncStorage.getItem(ALERT_KEY).then((v) => setOn(v === '1')).catch(() => {}); }, []);
  const change = async (next: boolean) => {
    setBlocked(false);
    setOn(next);
    try {
      if (next && !(await alertsAllowed(true))) { setOn(false); return setBlocked(true); }
      if (next) await planAlerts(alertText(t)); else await clearAlerts();
      await AsyncStorage.setItem(ALERT_KEY, next ? '1' : '0');
    } catch { setOn(!next); }
  };
  return (
    <>
      <H2>{t('Draw-night alert', '抽せん日のお知らせ')}</H2>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <P style={{ flex: 1 }}>{t('Remind me at 21:45 Japan time on draw nights', '抽せん日の21:45（日本時間）に知らせる')}</P>
          <Switch value={on} onValueChange={change} trackColor={{ true: C.greenFill, false: C.control }} accessibilityLabel={t('Draw-night alert', '抽せん日のお知らせ')} />
        </View>
        <P muted>{t('The result is normally in the app by then, but it can be later.', '通常はその時刻までに結果が反映されますが、遅れることもあります。')}</P>
        {blocked ? (
          <>
            <P style={{ color: C.amber }}>{t('Notifications are turned off for this app in iPhone Settings.', 'iPhoneの設定で、このアプリの通知がオフになっています。')}</P>
            <Button label={t('Open Settings', '設定を開く')} onPress={() => Linking.openSettings()} />
          </>
        ) : null}
      </Card>
    </>
  );
}
