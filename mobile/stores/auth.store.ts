import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../services/api';

interface User {
  id: string;
  name: string;
  email: string;
  mode: 'OWNER' | 'AGRONOMIST';
  avatarUrl?: string | null;
  authProvider?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  register: (name: string, email: string, password: string, mode: string) => Promise<void>;
  loginAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
  loadStoredAuth: () => Promise<void>;
  updateMode: (mode: 'OWNER' | 'AGRONOMIST') => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
  isGuest: false,

  login: async (email, password) => {
    const { data } = await authApi.login({ email, password });
    await AsyncStorage.setItem('@geofito:token', data.token);
    await AsyncStorage.setItem('@geofito:user', JSON.stringify(data.user));
    await AsyncStorage.removeItem('@geofito:isGuest');
    set({ user: data.user, token: data.token, isAuthenticated: true, isGuest: false });
  },

  loginWithGoogle: async (idToken) => {
    const { data } = await authApi.googleLogin({ idToken, mode: 'OWNER' });
    await AsyncStorage.setItem('@geofito:token', data.token);
    await AsyncStorage.setItem('@geofito:user', JSON.stringify(data.user));
    await AsyncStorage.removeItem('@geofito:isGuest');
    set({ user: data.user, token: data.token, isAuthenticated: true, isGuest: false });
  },

  register: async (name, email, password, mode) => {
    const { data } = await authApi.register({ name, email, password, mode });
    await AsyncStorage.setItem('@geofito:token', data.token);
    await AsyncStorage.setItem('@geofito:user', JSON.stringify(data.user));
    await AsyncStorage.removeItem('@geofito:isGuest');
    set({ user: data.user, token: data.token, isAuthenticated: true, isGuest: false });
  },

  loginAsGuest: async () => {
    const suffix = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    const email = `visitante-${suffix}@geofito.local`;
    const password = `guest-${suffix}`;
    const { data } = await authApi.register({
      name: 'Visitante',
      email,
      password,
      mode: 'OWNER',
    });

    await AsyncStorage.setItem('@geofito:token', data.token);
    await AsyncStorage.setItem('@geofito:user', JSON.stringify(data.user));
    await AsyncStorage.setItem('@geofito:isGuest', 'true');
    set({
      user: data.user,
      token: data.token,
      isAuthenticated: true,
      isGuest: true,
    });
  },

  logout: async () => {
    await AsyncStorage.multiRemove(['@geofito:token', '@geofito:user', '@geofito:isGuest']);
    set({ user: null, token: null, isAuthenticated: false, isGuest: false });
  },

  loadStoredAuth: async () => {
    try {
      const [token, userStr, isGuest] = await AsyncStorage.multiGet([
        '@geofito:token',
        '@geofito:user',
        '@geofito:isGuest',
      ]);
      if (token[1] && userStr[1]) {
        set({
          token: token[1],
          user: JSON.parse(userStr[1]),
          isAuthenticated: true,
          isGuest: isGuest[1] === 'true',
          isLoading: false,
        });
        return;
      }
    } catch {
      // silently fail
    }
    set({ isLoading: false });
  },

  updateMode: async (mode) => {
    await authApi.updateProfile({ mode });
    const user = get().user;
    if (user) {
      const updated = { ...user, mode };
      await AsyncStorage.setItem('@geofito:user', JSON.stringify(updated));
      set({ user: updated });
    }
  },
}));
