import NodeCache from 'node-cache';

const cache = new NodeCache({ stdTTL: 3600 });

export interface BiomeInfo {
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

const BIOMES_DATA: Record<string, BiomeInfo> = {
  'Cerrado': {
    name: 'Cerrado',
    nameKey: 'cerrado',
    area: '2.036.448 km²',
    percentage: '23,9%',
    states: ['GO', 'MT', 'MS', 'TO', 'BA', 'MG', 'PI', 'MA', 'SP', 'PR', 'RO', 'PA', 'AM', 'DF'],
    climate: 'Tropical sazonal',
    rainfall: '1.500 mm/ano',
    description: 'O Cerrado é a savana tropical mais rica em biodiversidade do mundo. Possui duas estações bem definidas: seca (abril a setembro) e chuvosa (outubro a março). É o berço das águas do Brasil, com nascentes dos principais rios.',
    color: '#C4822A',
  },
  'Mata Atlântica': {
    name: 'Mata Atlântica',
    nameKey: 'mata_atlantica',
    area: '1.315.460 km²',
    percentage: '15,5%',
    states: ['RS', 'SC', 'PR', 'SP', 'RJ', 'MG', 'ES', 'BA', 'SE', 'AL', 'PE', 'PB', 'RN', 'CE', 'PI', 'MA'],
    climate: 'Tropical úmido / Subtropical',
    rainfall: '1.200-2.500 mm/ano',
    description: 'Uma das florestas tropicais mais biodiversas e ameaçadas do planeta. Restam apenas 12-16% da cobertura original. Abriga mais de 8.000 espécies endêmicas de plantas e animais.',
    color: '#2D6A2D',
  },
  'Amazônia': {
    name: 'Amazônia',
    nameKey: 'amazonia',
    area: '4.196.943 km²',
    percentage: '49,3%',
    states: ['AM', 'PA', 'MT', 'RO', 'RR', 'AP', 'TO', 'MA', 'AC'],
    climate: 'Equatorial úmido',
    rainfall: '2.500-3.500 mm/ano',
    description: 'A maior floresta tropical do mundo, responsável por 10% de toda a biodiversidade terrestre. Vital para o ciclo hidrológico sul-americano e regulação climática global.',
    color: '#1A4A1A',
  },
  'Caatinga': {
    name: 'Caatinga',
    nameKey: 'caatinga',
    area: '844.453 km²',
    percentage: '9,9%',
    states: ['CE', 'RN', 'PB', 'PE', 'PI', 'AL', 'SE', 'BA', 'MG'],
    climate: 'Semiárido',
    rainfall: '250-700 mm/ano',
    description: 'O único bioma exclusivamente brasileiro. Vegeta única do mundo com plantas e animais adaptados ao clima semiárido. Mais de 2.000 espécies de plantas e 591 de aves foram registradas.',
    color: '#8B6914',
  },
  'Pampa': {
    name: 'Pampa',
    nameKey: 'pampa',
    area: '176.496 km²',
    percentage: '2,1%',
    states: ['RS'],
    climate: 'Subtropical',
    rainfall: '1.200-1.400 mm/ano',
    description: 'Campos temperados do sul do Brasil, compartilhados com Argentina e Uruguai. Rico em gramíneas nativas e fauna associada aos campos. Importante para pecuária e biodiversidade de campos nativos.',
    color: '#7B9E3E',
  },
  'Pantanal': {
    name: 'Pantanal',
    nameKey: 'pantanal',
    area: '150.355 km²',
    percentage: '1,8%',
    states: ['MT', 'MS'],
    climate: 'Tropical continental',
    rainfall: '1.000-1.400 mm/ano',
    description: 'A maior planície alagável do mundo e Patrimônio Natural Mundial pela UNESCO. Possui a maior concentração de fauna silvestre das Américas, com mais de 4.700 espécies conhecidas.',
    color: '#4A7A9E',
  },
};

const COORDINATE_BIOME_MAP: Array<{
  biome: string;
  bounds: { minLat: number; maxLat: number; minLon: number; maxLon: number };
}> = [
  { biome: 'Amazônia', bounds: { minLat: -14, maxLat: 5, minLon: -74, maxLon: -44 } },
  { biome: 'Cerrado', bounds: { minLat: -24, maxLat: -2, minLon: -60, maxLon: -41 } },
  { biome: 'Caatinga', bounds: { minLat: -15, maxLat: -2, minLon: -45, maxLon: -35 } },
  { biome: 'Mata Atlântica', bounds: { minLat: -33, maxLat: -4, minLon: -54, maxLon: -34 } },
  { biome: 'Pantanal', bounds: { minLat: -22, maxLat: -14, minLon: -59, maxLon: -53 } },
  { biome: 'Pampa', bounds: { minLat: -34, maxLat: -27, minLon: -57, maxLon: -49 } },
];

export class BiomeService {
  detectBiomeFromCoordinates(lat: number, lon: number): BiomeInfo | null {
    const cacheKey = `biome_${lat.toFixed(2)}_${lon.toFixed(2)}`;
    const cached = cache.get<BiomeInfo>(cacheKey);
    if (cached) return cached;

    // Simplified detection - in production use PostGIS with official IBGE shapefile
    let detected: string | null = null;
    let minDistance = Infinity;

    for (const entry of COORDINATE_BIOME_MAP) {
      const { bounds, biome } = entry;
      if (
        lat >= bounds.minLat &&
        lat <= bounds.maxLat &&
        lon >= bounds.minLon &&
        lon <= bounds.maxLon
      ) {
        const centerLat = (bounds.minLat + bounds.maxLat) / 2;
        const centerLon = (bounds.minLon + bounds.maxLon) / 2;
        const dist = Math.sqrt(Math.pow(lat - centerLat, 2) + Math.pow(lon - centerLon, 2));
        if (dist < minDistance) {
          minDistance = dist;
          detected = biome;
        }
      }
    }

    if (!detected) {
      // Default to Mata Atlântica if within Brazil but unmatched
      if (lat >= -34 && lat <= 5 && lon >= -74 && lon <= -34) {
        detected = 'Mata Atlântica';
      }
    }

    const result = detected ? BIOMES_DATA[detected] || null : null;
    if (result) cache.set(cacheKey, result);
    return result;
  }

  getBiomeByName(name: string): BiomeInfo | null {
    return BIOMES_DATA[name] || null;
  }

  getAllBiomes(): BiomeInfo[] {
    return Object.values(BIOMES_DATA);
  }
}

export const biomeService = new BiomeService();
