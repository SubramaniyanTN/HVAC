import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';
import { HVACStoreProvider } from '@/hooks/use-hvac-store';
import { AnimatedSplashOverlay } from '@/components/animated-icon';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <HVACStoreProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AnimatedSplashOverlay />
        <Stack screenOptions={{ headerShown: false }} initialRouteName="(tabs)">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="unit/[id]" options={{ headerShown: true, presentation: 'card', title: 'Unit Detail', headerBackTitle: 'Back' }} />
        </Stack>
      </ThemeProvider>
    </HVACStoreProvider>
  );
}
