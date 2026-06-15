import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useAuthStore } from '../stores/auth.store';
import { Colors } from '../constants/colors';
import { installGlobalErrorHandlers } from '../services/error-logging';

function useAuthRedirect() {
  const { isLoading, isAuthenticated } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inPublicLegal = String(segments[0]) === 'legal';

    if (!isAuthenticated && !inAuthGroup && !inPublicLegal) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, segments]);
}

export default function RootLayout() {
  const { isLoading, loadStoredAuth } = useAuthStore();

  useEffect(() => {
    installGlobalErrorHandlers();
    loadStoredAuth();
  }, []);

  useAuthRedirect();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" backgroundColor={Colors.background} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="legal/privacy"
          options={{
            headerShown: true,
            headerTitle: 'Privacidade',
            headerStyle: { backgroundColor: Colors.background },
            headerTintColor: Colors.primary,
            headerBackTitle: 'Voltar',
          }}
        />
        <Stack.Screen
          name="legal/terms"
          options={{
            headerShown: true,
            headerTitle: 'Termos',
            headerStyle: { backgroundColor: Colors.background },
            headerTintColor: Colors.primary,
            headerBackTitle: 'Voltar',
          }}
        />
        <Stack.Screen
          name="legal/about"
          options={{
            headerShown: true,
            headerTitle: 'Sobre',
            headerStyle: { backgroundColor: Colors.background },
            headerTintColor: Colors.primary,
            headerBackTitle: 'Voltar',
          }}
        />
        <Stack.Screen
          name="identification/[id]"
          options={{
            headerShown: true,
            headerTitle: 'Identificação',
            headerStyle: { backgroundColor: Colors.background },
            headerTintColor: Colors.primary,
            headerBackTitle: 'Voltar',
          }}
        />
        <Stack.Screen
          name="chat"
          options={{
            headerShown: true,
            headerTitle: 'Assistente GeoFito',
            headerStyle: { backgroundColor: Colors.background },
            headerTintColor: Colors.primary,
            headerBackTitle: 'Voltar',
          }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}
