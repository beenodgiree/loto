import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { startAds } from '../src/ads/ads';
import { DataProvider } from '../src/data/store';
import { LangProvider, useLang } from '../src/i18n';
import { C } from '../src/theme';

type IconName = keyof typeof Ionicons.glyphMap;

function AppTabs() {
  const { t } = useLang();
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
        tabBarLabelStyle: { fontSize: 11, lineHeight: 15, paddingBottom: 2 },
      }}
    >
      <Tabs.Screen name="index" options={tab(t('Results', '結果'), 'trophy-outline')} />
      <Tabs.Screen name="predictions" options={tab(t('Predictions', '予測'), 'flask-outline')} />
      <Tabs.Screen name="lab" options={tab(t('Reverse Lab', '逆予測ラボ'), 'funnel-outline')} />
      <Tabs.Screen name="accuracy" options={tab(t('Accuracy', '精度'), 'stats-chart-outline')} />
      <Tabs.Screen name="about" options={tab(t('About', '情報'), 'information-circle-outline')} />
    </Tabs>
  );
}

export default function RootLayout() {
  // Ask Apple's tracking question and start ads shortly after the first screen is visible.
  useEffect(() => {
    const timer = setTimeout(() => { startAds(); }, 1200);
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
