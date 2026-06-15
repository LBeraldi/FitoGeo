import Constants from 'expo-constants';

const getDevApiOrigin = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;

  const host = hostUri?.split(':')[0];
  return host ? `http://${host}:3001` : 'http://localhost:3001';
};

const configuredApiOrigin = process.env.EXPO_PUBLIC_API_ORIGIN?.trim();

export const API_ORIGIN = configuredApiOrigin || (__DEV__
  ? getDevApiOrigin()
  : 'https://api.geofito.com.br');

export const API_BASE_URL = `${API_ORIGIN}/api`;
