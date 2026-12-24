import AsyncStorage from '@react-native-async-storage/async-storage';
import { alertsAllowed, clearAlerts, planAlerts } from './alert';

export const ALERT_KEY = 'loto-intelligence.draw-alert';
type T = (en: string, ja: string) => string;
export const alertText = (t: T) => ({
  title: t('LOTO 7 draw night', 'ロト7 抽せん日'),
  body: t('Tonight’s result should be in. Open the app to check your lines.', '今夜の結果がそろう時間です。アプリを開いて照合しましょう。'),
});

/** On every start: extend the list for Pro users who want alerts, and clear it for anyone who no longer has Pro. */
export async function keepAlerts(pro: boolean, t: T) {
  if ((await AsyncStorage.getItem(ALERT_KEY)) !== '1') return;
  if (pro && (await alertsAllowed(false))) await planAlerts(alertText(t));
  else if (!pro) await clearAlerts();
}
