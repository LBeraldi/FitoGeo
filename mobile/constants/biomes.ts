export const BIOMES = [
  'Amazônia',
  'Cerrado',
  'Mata Atlântica',
  'Caatinga',
  'Pampa',
  'Pantanal',
] as const;

export type Biome = (typeof BIOMES)[number];

export const BIOME_ICONS: Record<string, string> = {
  Amazônia: '🌳',
  Cerrado: '🌾',
  'Mata Atlântica': '🌿',
  Caatinga: '🌵',
  Pampa: '🍃',
  Pantanal: '🦜',
};

export const CATEGORY_LABELS: Record<string, string> = {
  FLORA: 'Flora',
  FAUNA: 'Fauna',
  PEST: 'Praga',
  PATHOGEN: 'Patógeno',
};

export const CONSERVATION_LABELS: Record<string, string> = {
  LC: 'Menos preocupante',
  NT: 'Quase ameaçada',
  VU: 'Vulnerável',
  EN: 'Em perigo',
  CR: 'Criticamente em perigo',
  EW: 'Extinta na natureza',
  EX: 'Extinta',
  NE: 'Não avaliada',
};
