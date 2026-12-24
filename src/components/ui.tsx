import { ReactNode, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdBanner } from '../ads/AdBanner';
import { useData } from '../data/store';
import { useLang } from '../i18n';
import { C, mono } from '../theme';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * kind:
 *  official — a drawn winning number (solid mint)
 *  bonus    — a drawn bonus number (solid, muted)
 *  predicted — a number from an experimental line (dashed amber outline)
 *  predictedHit — a predicted number that later turned out to be drawn (dashed + mint text)
 *  excluded — a number the Reverse Lab leaves out (struck through)
 */
export type BallKind = 'official' | 'bonus' | 'predicted' | 'predictedHit' | 'excluded' | 'excludedWrong' | 'plain';

export function Ball({ n, kind, size = 38 }: { n: number; kind: BallKind; size?: number }) {
  const s = ballStyles[kind];
  const { t } = useLang();
  const spoken: Record<BallKind, string> = {
    official: t(`winning number ${n}`, `当せん番号 ${n}`),
    bonus: t(`bonus number ${n}`, `ボーナス数字 ${n}`),
    predicted: t(`predicted ${n}, not drawn`, `予測 ${n}、外れ`),
    predictedHit: t(`predicted ${n}, drawn`, `予測 ${n}、的中`),
    excluded: t(`left out ${n}`, `除外 ${n}`),
    excludedWrong: t(`left out ${n}, but it was drawn`, `除外 ${n}、ただし当せん番号`),
    plain: String(n),
  };
  return (
    <View
      accessible
      accessibilityLabel={spoken[kind]}
      style={[styles.ball, { width: size, height: size, borderRadius: size / 2 }, s.box]}
    >
      <Text style={[styles.ballText, { fontSize: size * 0.4 }, s.text]}>{pad(n)}</Text>
    </View>
  );
}

const ballStyles: Record<BallKind, { box: ViewStyle; text: object }> = {
  official: { box: { backgroundColor: C.greenFill, borderColor: C.greenFill }, text: { color: C.greenInk } },
  bonus: { box: { backgroundColor: C.surface, borderColor: C.control }, text: { color: C.text } },
  predicted: { box: { borderStyle: 'dashed', borderColor: C.amber, backgroundColor: 'transparent' }, text: { color: C.amber } },
  predictedHit: { box: { borderStyle: 'dashed', borderColor: C.green, backgroundColor: C.tint }, text: { color: C.green } },
  excluded: { box: { borderStyle: 'dashed', borderColor: C.control, backgroundColor: 'transparent' }, text: { color: C.muted, textDecorationLine: 'line-through' } },
  excludedWrong: { box: { borderStyle: 'dashed', borderColor: C.red, backgroundColor: C.redBg }, text: { color: C.red, textDecorationLine: 'line-through' } },
  plain: { box: { borderColor: C.border, backgroundColor: C.panel }, text: { color: C.text } },
};

export function Balls({ items, kind, size, gap }: { items: number[]; kind: BallKind | ((n: number) => BallKind); size?: number; gap?: number }) {
  return (
    <View style={[styles.balls, gap != null && { gap }]}>
      {items.map((n) => (
        <Ball key={n} n={n} kind={typeof kind === 'function' ? kind(n) : kind} size={size} />
      ))}
    </View>
  );
}

/** Label that always sits next to numbers so a prediction can't be mistaken for a result. */
export function Tag({ kind, children }: { kind: 'official' | 'experimental' | 'simulated' | 'info' | 'warn'; children: ReactNode }) {
  const map = {
    official: { bg: C.tint, fg: C.green },
    experimental: { bg: C.amberBg, fg: C.amber },
    simulated: { bg: C.amberBg, fg: C.amber },
    info: { bg: C.surface, fg: C.muted },
    warn: { bg: C.redBg, fg: C.red },
  }[kind];
  return (
    <View style={[styles.tag, { backgroundColor: map.bg }]}>
      <Text style={[styles.tagText, { color: map.fg }]}>{children}</Text>
    </View>
  );
}

export function Card({ children, accent, style }: { children: ReactNode; accent?: 'green' | 'amber'; style?: ViewStyle }) {
  return (
    <View style={[styles.card, accent && { borderTopWidth: 3, borderTopColor: accent === 'green' ? C.green : C.amber }, style]}>
      {children}
    </View>
  );
}

export function Screen({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const { refresh, status } = useData();
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={<RefreshControl refreshing={status === 'checking'} onRefresh={() => refresh(true)} tintColor={C.green} colors={[C.green]} />}
      >
        <Text style={styles.h1} accessibilityRole="header">{title}</Text>
        {intro ? <Text style={styles.intro}>{intro}</Text> : null}
        {children}
      </ScrollView>
      <AdBanner />
    </SafeAreaView>
  );
}

/** "Updated …" line: when the data was published and when the app last checked. */
export function Freshness() {
  const { data, status, checkedAt } = useData();
  const { t } = useLang();
  const ago = (iso: string | null) => {
    if (!iso) return '';
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (m < 1) return t('just now', 'たった今');
    if (m < 60) return t(`${m} min ago`, `${m}分前`);
    const h = Math.round(m / 60);
    if (h < 48) return t(`${h} h ago`, `${h}時間前`);
    return t(`${Math.round(h / 24)} days ago`, `${Math.round(h / 24)}日前`);
  };
  const state =
    status === 'checking' ? t('Checking for new results…', '新しい結果を確認中…')
      : status === 'offline' ? t('Offline · showing saved data', 'オフライン · 保存済みのデータ')
        : status === 'rejected' ? t('An update failed its checks and was ignored', '更新データがチェックに失敗したため使用していません')
          : checkedAt ? t(`Checked ${ago(checkedAt)} · pull down to refresh`, `${ago(checkedAt)}に確認 · 下に引いて更新`) : '';
  return (
    <Text style={styles.meta} accessibilityLiveRegion="polite">
      {t(`Data updated ${ago(data.publishedAt)}`, `データ更新 ${ago(data.publishedAt)}`)}{state ? ` · ${state}` : ''}
    </Text>
  );
}

/** Shows the first `initial` children, then a button for the rest. */
export function More({ items, initial, render, moreLabel }: { items: unknown[]; initial: number; render: (item: any, i: number) => ReactNode; moreLabel: (rest: number) => string }) {
  const [open, setOpen] = useState(false);
  const { t } = useLang();
  const shown = open ? items : items.slice(0, initial);
  return (
    <>
      {shown.map(render)}
      {items.length > initial ? (
        <Button label={open ? t('Show less', '閉じる') : moreLabel(items.length - initial)} onPress={() => setOpen(!open)} />
      ) : null}
    </>
  );
}

export function H2({ children }: { children: ReactNode }) {
  return <Text style={styles.h2} accessibilityRole="header">{children}</Text>;
}

export function P({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  return <Text style={[styles.p, muted && { color: C.muted }, style]}>{children}</Text>;
}

export function Meta({ children }: { children: ReactNode }) {
  return <Text style={styles.meta}>{children}</Text>;
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && { backgroundColor: C.greenFill, borderColor: C.greenFill }]}
    >
      <Text style={[styles.chipText, on && { color: C.greenInk }]}>{label}</Text>
    </Pressable>
  );
}

export function Button({ label, onPress, disabled, a11y }: { label: string; onPress: () => void; disabled?: boolean; a11y?: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y ?? label} hitSlop={6}
      style={({ pressed }) => [styles.button, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

/** 0/7 … 7/7 distribution as a row of bars with counts. */
export function Histogram({ counts, highlight }: { counts: number[]; highlight?: number }) {
  const max = Math.max(1, ...counts);
  return (
    <View style={styles.hist}>
      {counts.map((c, i) => (
        <View key={i} style={styles.histCol}>
          <Text style={styles.histCount}>{c}</Text>
          <View style={styles.histTrack}>
            <View style={[styles.histBar, { height: `${(c / max) * 100}%` },
              i === highlight && { backgroundColor: C.amber }, c === 0 && { height: 0 }]} />
          </View>
          <Text style={styles.histLabel}>{i}/7</Text>
        </View>
      ))}
    </View>
  );
}

export function Row({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, strong && { color: C.green, fontWeight: '700' }]}>{value}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 18, paddingBottom: 48, gap: 14 },
  h1: { color: C.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.5, marginTop: 6 },
  intro: { color: C.muted, fontSize: 16, lineHeight: 23 },
  h2: { color: C.text, fontSize: 20, fontWeight: '700', marginTop: 8 },
  p: { color: C.text, fontSize: 15, lineHeight: 22 },
  meta: { color: C.muted, fontSize: 13, ...mono },
  card: { backgroundColor: C.panel, borderColor: C.border, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  balls: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ball: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  ballText: { fontWeight: '700', ...mono },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: C.control, backgroundColor: C.surface },
  chipText: { color: C.text, fontSize: 14, fontWeight: '600' },
  button: { alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: C.control, backgroundColor: C.surface },
  buttonText: { color: C.text, fontSize: 15, fontWeight: '700' },
  hist: { flexDirection: 'row', gap: 4, height: 110, alignItems: 'flex-end' },
  histCol: { flex: 1, alignItems: 'center', gap: 3, height: '100%' },
  histTrack: { flex: 1, width: '70%', justifyContent: 'flex-end' },
  histBar: { width: '100%', backgroundColor: C.green, borderRadius: 3, minHeight: 2 },
  histCount: { color: C.muted, fontSize: 10, ...mono },
  histLabel: { color: C.muted, fontSize: 10, ...mono },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  rowLabel: { color: C.muted, fontSize: 14, flex: 1 },
  rowValue: { color: C.text, fontSize: 14, ...mono, textAlign: 'right' },
});
