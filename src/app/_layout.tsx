import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { migrate } from '@/lib/db';
import { useAppTheme } from '@/lib/theme';

export default function RootLayout() {
  const t = useAppTheme();
  const base = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, background: t.background, card: t.background, text: t.text, primary: t.primary, border: t.border },
  };
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="auto" />
      <SQLiteProvider databaseName="recipes.db" onInit={migrate}>
        <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
          <Stack.Screen name="index" options={{ title: 'レシピ' }} />
          <Stack.Screen name="recipe/edit" options={{ title: 'レシピの準備' }} />
          <Stack.Screen name="recipe/[id]" options={{ title: '' }} />
          <Stack.Screen name="cook/[id]" options={{ title: '調理中' }} />
          <Stack.Screen name="step/[id]" options={{ title: '工程の編集' }} />
        </Stack>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
