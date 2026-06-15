import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { API_BASE_URL } from './api-origin';

type ClientErrorLevel = 'debug' | 'info' | 'warning' | 'error' | 'fatal';

type ClientErrorPayload = {
  level?: ClientErrorLevel;
  event?: string;
  message: string;
  stack?: string;
  route?: string;
  context?: Record<string, unknown>;
};

let globalHandlersInstalled = false;

const normalizeError = (error: unknown) => {
  if (error instanceof Error) {
    return {
      message: error.message || 'Erro sem mensagem',
      stack: error.stack,
    };
  }

  if (typeof error === 'string') {
    return { message: error };
  }

  try {
    return {
      message: JSON.stringify(error),
    };
  } catch {
    return {
      message: String(error),
    };
  }
};

const getDeviceContext = () => ({
  os: Platform.OS,
  osVersion: Platform.Version,
  expoRuntimeVersion: Constants.expoRuntimeVersion,
  executionEnvironment: Constants.executionEnvironment,
  appOwnership: Constants.appOwnership,
  deviceName: (Constants as any).deviceName,
});

export const reportClientError = async (payload: ClientErrorPayload) => {
  try {
    const token = await AsyncStorage.getItem('@geofito:token');

    await axios.post(
      `${API_BASE_URL}/client-logs`,
      {
        source: 'mobile',
        level: payload.level || 'error',
        event: payload.event,
        message: payload.message,
        stack: payload.stack,
        route: payload.route,
        appVersion: Constants.expoConfig?.version || Constants.manifest?.version,
        platform: Platform.OS,
        device: getDeviceContext(),
        context: {
          ...payload.context,
          expoChannel: (Constants.expoConfig as any)?.updates?.channel,
        },
      },
      {
        timeout: 10000,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      }
    );
  } catch {
    // Logging must never break the user flow.
  }
};

export const reportCaughtError = (
  error: unknown,
  event: string,
  context?: Record<string, unknown>
) => {
  const normalized = normalizeError(error);
  void reportClientError({
    level: 'error',
    event,
    message: normalized.message,
    stack: normalized.stack,
    context,
  });
};

export const installGlobalErrorHandlers = () => {
  if (globalHandlersInstalled) return;
  globalHandlersInstalled = true;

  const errorUtils = (globalThis as any).ErrorUtils;
  if (errorUtils?.setGlobalHandler) {
    const previousHandler = errorUtils.getGlobalHandler?.();

    errorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
      const normalized = normalizeError(error);
      void reportClientError({
        level: isFatal ? 'fatal' : 'error',
        event: 'global_js_error',
        message: normalized.message,
        stack: normalized.stack,
        context: { isFatal: Boolean(isFatal) },
      });

      if (typeof previousHandler === 'function') {
        previousHandler(error, isFatal);
      }
    });
  }

  const maybeGlobal = globalThis as any;
  if (typeof maybeGlobal.addEventListener === 'function') {
    maybeGlobal.addEventListener('unhandledrejection', (event: any) => {
      const normalized = normalizeError(event?.reason || event);
      void reportClientError({
        level: 'error',
        event: 'unhandled_promise_rejection',
        message: normalized.message,
        stack: normalized.stack,
      });
    });
  }
};
