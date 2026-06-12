import { create } from 'zustand';
import * as Location from 'expo-location';
import { biomeApi } from '../services/api';

interface BiomeInfo {
  name: string;
  nameKey: string;
  area: string;
  percentage: string;
  states: string[];
  climate: string;
  rainfall: string;
  description: string;
  color: string;
}

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface StateInfo {
  code: string;
  name: string;
  region?: string;
  ibgeCode?: string;
}

interface MunicipalityInfo {
  code: string;
  name: string;
  stateCode: string;
}

interface BiomeState {
  currentBiome: BiomeInfo | null;
  coordinates: Coordinates | null;
  state: StateInfo | null;
  municipality: MunicipalityInfo | null;
  locationError: string | null;
  locationSource: 'gps' | 'ip' | null;
  detectionSource: 'ibge-arcgis' | 'local-fallback' | null;
  isLoadingLocation: boolean;
  detectBiome: () => Promise<void>;
  setManualBiome: (biome: BiomeInfo) => void;
}

export const useBiomeStore = create<BiomeState>((set) => ({
  currentBiome: null,
  coordinates: null,
  state: null,
  municipality: null,
  locationError: null,
  locationSource: null,
  detectionSource: null,
  isLoadingLocation: false,

  detectBiome: async () => {
    set({ isLoadingLocation: true, locationError: null });

    // 1) Try GPS first
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        const { latitude, longitude } = location.coords;

        try {
          const { data } = await biomeApi.detect(latitude, longitude);
          set({
            currentBiome: data.biome,
            coordinates: { latitude, longitude },
            state: data.state || null,
            municipality: data.municipality || null,
            locationSource: 'gps',
            detectionSource: data.source || null,
            isLoadingLocation: false,
            locationError: null,
          });
          return;
        } catch {
          // GPS coords outside Brazil — fall through to IP detection
        }
      }
    } catch {
      // GPS failed — fall through to IP detection
    }

    // 2) Fallback: detect by IP (uses computer's location in dev)
    try {
      const { data } = await biomeApi.detectFromIp();
      set({
        currentBiome: data.biome,
        coordinates: data.coordinates,
        state: data.state || null,
        municipality: data.municipality || null,
        locationSource: 'ip',
        detectionSource: data.source || null,
        isLoadingLocation: false,
        locationError: null,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Não foi possível detectar localização';
      set({
        locationError: msg,
        isLoadingLocation: false,
        state: null,
        municipality: null,
        detectionSource: null,
      });
    }
  },

  setManualBiome: (biome) => set({ currentBiome: biome }),
}));
