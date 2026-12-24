import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { startAds } from '../src/ads/ads';
import { isPro, startPro, usePro } from '../src/pro/store';
import { keepAlerts } from '../src/pro/text';
import { DataProvider } from '../src/data/store';
import { LangProvider, useLang } from '../src/i18n';
import { C } from '../src/theme';

type IconName = keyof typeof Ionicons.glyphMap;

function AppTabs() {
  const { t } = useLang();
  const { pro } = usePro();
  // Runs again when Pro is bought or lost, or the language changes, so the alert text is always right.
  useEffect(() => { startPro().then(() => keepAlerts(isPro(), t)).catch(() => {}); }, [pro, t]);
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ color, size }: { color: unknown; size: number }) => <Ionicons name={icon} color={String(color ?? C.muted)} size={size} />,
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: C.bg },
        tabBarStyle: { backgroundColor: C.panel, borderTopColor: C.border },
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.muted,
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarLabelStyle: { fontSize: 10, lineHeight: 13, flexShrink: 0, marginHorizontal: 0 },
      }}
    >
      <Tabs.Screen name="index" options={tab(t('Results', '結果'), 'trophy-outline')} />
      <Tabs.Screen name="predictions" options={tab(t('Predict', '予測'), 'flask-outline')} />
      <Tabs.Screen name="smart" options={tab(t('Smart', '買い方'), 'grid-outline')} />
      <Tabs.Screen name="lab" options={tab(t('Reverse', '逆予測'), 'funnel-outline')} />
      <Tabs.Screen name="accuracy" options={tab(t('Accuracy', '精度'), 'stats-chart-outline')} />
      <Tabs.Screen name="history" options={{ href: null }} />
      <Tabs.Screen name="pro" options={{ href: null }} />
      <Tabs.Screen name="about" options={tab(t('About', '情報'), 'information-circle-outline')} />
    </Tabs>
  );
}

export default function RootLayout() {
  // Ask Apple's tracking question and start ads shortly after the first screen is visible.
  // Pro users get neither. If the App Store is slow to answer, wait a few seconds at most.
  useEffect(() => {
    const timer = setTimeout(async () => {
      await Promise.race([startPro(), new Promise((done) => setTimeout(done, 4000))]);
      if (!isPro()) startAds();
    }, 1200);
    return () => clearTimeout(timer);
  }, []);
  return (
    <SafeAreaProvider>
      <LangProvider>
        <DataProvider>
          <StatusBar style="light" />
          <AppTabs />
        </DataProvider>
      </LangProvider>
    </SafeAreaProvider>
  );
}
