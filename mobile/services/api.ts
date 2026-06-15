import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, API_ORIGIN } from './api-origin';
import { reportClientError } from './error-logging';

export { API_ORIGIN };

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

const friendlyApiMessage = (error: any): string => {
  const serverMessage = error.response?.data?.error;
  if (typeof serverMessage === 'string' && serverMessage.trim()) return serverMessage;

  if (error.code === 'ECONNABORTED') {
    return 'A operação demorou mais que o esperado. Verifique a internet e tente novamente.';
  }

  if (!error.response) {
    return 'Não foi possível conectar ao servidor. Verifique a internet ou se a API está ligada.';
  }

  if (error.response.status === 401) return 'Sua sessão expirou. Entre novamente.';
  if (error.response.status === 502 || error.response.status === 504) {
    return 'O servidor esta online, mas nao conseguiu concluir a operacao agora. Verifique o banco de dados da API e tente novamente.';
  }
  if (error.response.status === 413)
    return 'A imagem está grande demais. Tente uma foto menor ou mais comprimida.';
  if (error.response.status >= 500) {
    return 'O servidor não conseguiu concluir a análise agora. Tente novamente em alguns instantes.';
  }

  return error.message || 'Erro de conexão com o servidor';
};

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('@geofito:token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = friendlyApiMessage(error);
    const method = String(error.config?.method || 'GET').toUpperCase();
    const route = `${method} ${error.config?.url || 'unknown'}`;

    void reportClientError({
      level: error.response?.status >= 500 || !error.response ? 'error' : 'warning',
      event: 'api_request_failed',
      message,
      route,
      stack: error.stack,
      context: {
        apiOrigin: API_ORIGIN,
        status: error.response?.status,
        code: error.code,
        response: error.response?.data,
        params: error.config?.params,
      },
    });

    return Promise.reject(new Error(message));
  }
);

// Auth
export const authApi = {
  register: (data: { name: string; email: string; password: string; mode: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) => api.post('/auth/login', data),
  googleLogin: (data: { idToken: string; mode?: 'OWNER' | 'AGRONOMIST' }) =>
    api.post('/auth/google', data),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data: { name?: string; mode?: string }) => api.patch('/auth/profile', data),
};

// Biomes
export const biomeApi = {
  detect: (lat: number, lon: number) => api.get('/biomes/detect', { params: { lat, lon } }),
  detectFromIp: () => api.get('/biomes/detect-ip'),
  getAll: () => api.get('/biomes'),
  getByName: (name: string) => api.get(`/biomes/${encodeURIComponent(name)}`),
};

// Identifications
export const identificationApi = {
  identify: (formData: FormData) =>
    api.post('/identifications', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    }),
  getAll: (params?: { page?: number; limit?: number; biome?: string; category?: string }) =>
    api.get('/identifications', { params }),
  getById: (id: string) => api.get(`/identifications/${id}`),
  feedback: (
    id: string,
    data: {
      verdict: 'confirmed' | 'incorrect' | 'unsure';
      reason?: string;
      notes?: string;
    }
  ) => api.post(`/identifications/${id}/feedback`, data),
  delete: (id: string) => api.delete(`/identifications/${id}`),
};

// Chat
export const chatApi = {
  createSession: (data: { biome?: string; title?: string }) => api.post('/chat/sessions', data),
  getSessions: () => api.get('/chat/sessions'),
  getSession: (id: string) => api.get(`/chat/sessions/${id}`),
  deleteSession: (id: string) => api.delete(`/chat/sessions/${id}`),
  sendMessage: (formData: FormData) =>
    api.post('/chat/message', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 90000,
    }),
};

// Legislation
export const legislationApi = {
  getByBiome: (biome: string) => api.get(`/legislation/${encodeURIComponent(biome)}`),
  getLicensingByState: (stateCode: string) =>
    api.get(`/legislation/licensing/${encodeURIComponent(stateCode)}`),
  getAll: () => api.get('/legislation'),
  search: (q: string, biome?: string) => api.get('/legislation/search', { params: { q, biome } }),
};

export default api;
