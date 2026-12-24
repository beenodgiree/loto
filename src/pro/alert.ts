// A reminder on draw nights, planned on the phone itself. No server, no account and nothing is sent anywhere.
import * as Notifications from 'expo-notifications';
import { drawNights } from './nights';

const PREFIX = 'draw-night-';
type Text = { title: string; body: string };

export async function alertsAllowed(ask: boolean): Promise<boolean> {
  let now = await Notifications.getPermissionsAsync();
  if (!now.granted && ask && now.canAskAgain) {
    now = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  }
  return now.granted;
}

export async function clearAlerts() {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

/** Plan the next draw nights. Called again each time the app opens, so the list never runs out for regular users. */
export async function planAlerts({ title, body }: Text) {
  await clearAlerts();
  for (const date of drawNights(new Date(), 26)) {
    await Notifications.scheduleNotificationAsync({
      identifier: PREFIX + date.toISOString().slice(0, 10),
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  }
}
