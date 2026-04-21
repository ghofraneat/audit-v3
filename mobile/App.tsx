// App.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fontAssets } from './src/theme/fonts';
import RootNavigator from './src/navigation/RootNavigator';
import { syncService } from './src/db/sync.service';

SplashScreen.preventAutoHideAsync();
const queryClient = new QueryClient();

// ── Error Boundary ─────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null };
  static getDerivedStateFromError(e: Error) { return { error: e }; }
  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, backgroundColor: '#0A0F1C', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: '#f87171', fontSize: 16, fontWeight: '700', marginBottom: 12 }}>
            Erreur détectée
          </Text>
          <Text style={{ color: '#94a3b8', fontSize: 12, textAlign: 'center' }}>
            {(this.state.error as Error).message}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  useEffect(() => {
    // SQLite init en arrière-plan — ne bloque pas l'UI
    syncService.init().catch(e => console.warn('[App] syncService:', e));
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  // Attendre les fonts max 3s puis continuer quand même
  const [timeout, setTimeoutReached] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTimeoutReached(true), 3000);
    return () => clearTimeout(t);
  }, []);

  if (!fontsLoaded && !fontError && !timeout) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0A0F1C', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#00C853" />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <RootNavigator />
            <StatusBar style="light" />
          </QueryClientProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}