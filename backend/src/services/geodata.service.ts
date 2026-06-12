import { biomeService, BiomeInfo } from './biome.service';

const BIOME_LAYER_URL =
  process.env.IBGE_BIOME_LAYER_URL ||
  'https://pamgia.ibama.gov.br/server/rest/services/01_Publicacoes_Bases/biomas_ibge_250k_2019/MapServer/2/query';

const STATE_LAYER_URL =
  process.env.IBGE_STATE_LAYER_URL ||
  'https://pamgia.ibama.gov.br/server/rest/services/BasesSincronizadas/lim_unidades_federacao_ibge_a/FeatureServer/0/query';

const MUNICIPALITY_LAYER_URL =
  process.env.IBGE_MUNICIPALITY_LAYER_URL ||
  'https://pamgia.ibama.gov.br/server/rest/services/BasesSincronizadas/lim_municipios_ibge_a/FeatureServer/0/query';

export interface StateInfo {
  code: string;
  name: string;
  region?: string;
  ibgeCode?: string;
}

export interface MunicipalityInfo {
  code: string;
  name: string;
  stateCode: string;
}

export interface CoordinateDetection {
  biome: BiomeInfo;
  state: StateInfo | null;
  municipality: MunicipalityInfo | null;
  coordinates: { latitude: number; longitude: number };
  source: 'ibge-arcgis' | 'local-fallback';
}

interface ArcGisResponse<T> {
  features?: Array<{ attributes?: T }>;
  error?: { message?: string };
}

const buildPointQuery = (baseUrl: string, lat: number, lon: number, outFields: string): string => {
  const url = new URL(baseUrl);
  url.searchParams.set('f', 'json');
  url.searchParams.set('geometry', `${lon},${lat}`);
  url.searchParams.set('geometryType', 'esriGeometryPoint');
  url.searchParams.set('inSR', '4674');
  url.searchParams.set('spatialRel', 'esriSpatialRelIntersects');
  url.searchParams.set('outFields', outFields);
  url.searchParams.set('returnGeometry', 'false');
  return url.toString();
};

const fetchArcGisAttributes = async <T>(
  baseUrl: string,
  lat: number,
  lon: number,
  outFields: string
): Promise<T | null> => {
  const response = await fetch(buildPointQuery(baseUrl, lat, lon, outFields));
  const data = (await response.json()) as ArcGisResponse<T>;
  if (!response.ok || data.error) {
    throw new Error(data.error?.message || `ArcGIS respondeu HTTP ${response.status}`);
  }
  return data.features?.[0]?.attributes || null;
};

export class GeoDataService {
  async detectFromCoordinates(lat: number, lon: number): Promise<CoordinateDetection | null> {
    try {
      const biomeAttributes = await fetchArcGisAttributes<{ bioma?: string }>(
        BIOME_LAYER_URL,
        lat,
        lon,
        'bioma,cd_bioma'
      );
      const [stateAttributes, municipalityAttributes] = await Promise.all([
        fetchArcGisAttributes<{
          sigla_uf?: string;
          nm_uf?: string;
          nm_regiao?: string;
          cd_uf?: string;
        }>(STATE_LAYER_URL, lat, lon, 'sigla_uf,nm_uf,nm_regiao,cd_uf').catch(() => null),
        fetchArcGisAttributes<{
          cd_mun?: string;
          nm_mun?: string;
          sigla_uf?: string;
        }>(MUNICIPALITY_LAYER_URL, lat, lon, 'cd_mun,nm_mun,sigla_uf').catch(() => null),
      ]);

      const biomeName = biomeAttributes?.bioma;
      const biome = biomeName ? biomeService.getBiomeByName(biomeName) : null;
      if (!biome) return null;

      return {
        biome,
        state: stateAttributes?.sigla_uf
          ? {
              code: stateAttributes.sigla_uf,
              name: stateAttributes.nm_uf || stateAttributes.sigla_uf,
              region: stateAttributes.nm_regiao?.trim(),
              ibgeCode: stateAttributes.cd_uf,
            }
          : null,
        municipality: municipalityAttributes?.nm_mun
          ? {
              code: municipalityAttributes.cd_mun || '',
              name: municipalityAttributes.nm_mun,
              stateCode: municipalityAttributes.sigla_uf || stateAttributes?.sigla_uf || '',
            }
          : null,
        coordinates: { latitude: lat, longitude: lon },
        source: 'ibge-arcgis',
      };
    } catch {
      const biome = biomeService.detectBiomeFromCoordinates(lat, lon);
      if (!biome) return null;
      return {
        biome,
        state: null,
        municipality: null,
        coordinates: { latitude: lat, longitude: lon },
        source: 'local-fallback',
      };
    }
  }
}

export const geoDataService = new GeoDataService();
