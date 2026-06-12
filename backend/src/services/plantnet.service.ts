import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import type { IdentificationResult } from './anthropic.service';

const PLANTNET_API_URL = process.env.PLANTNET_API_URL || 'https://my-api.plantnet.org/v2';
const PLANTNET_PROJECT = process.env.PLANTNET_PROJECT || 'k-brazil';
const PLANTNET_FALLBACK_PROJECT = process.env.PLANTNET_FALLBACK_PROJECT || 'all';
const PLANTNET_LANGUAGE = process.env.PLANTNET_LANGUAGE || 'pt';
const PLANTNET_RESULTS = Number(process.env.PLANTNET_RESULTS || 5);
const PLANTNET_MIN_SCORE = Number(process.env.PLANTNET_MIN_SCORE || 0.05);
const PLANTNET_ACCEPT_SCORE = Number(process.env.PLANTNET_ACCEPT_SCORE || 0.12);
const PLANTNET_MAX_IMAGES = 5;
const PLANTNET_ORGANS = ['auto', 'leaf', 'flower', 'fruit', 'bark'] as const;
type PlantNetOrgan = (typeof PLANTNET_ORGANS)[number];

export interface PlantNetStatus {
  provider: 'plantnet';
  project: string;
  fallbackProject: string;
  language: string;
  keyConfigured: boolean;
  available: boolean | null;
  lastError: string | null;
}

interface PlantNetSpecies {
  scientificName?: string;
  scientificNameWithoutAuthor?: string;
  commonNames?: string[];
  genus?: { scientificName?: string; scientificNameWithoutAuthor?: string };
  family?: { scientificName?: string; scientificNameWithoutAuthor?: string };
}

interface PlantNetResult {
  score: number;
  species: PlantNetSpecies;
  gbif?: { id?: string };
  powo?: { id?: string };
}

interface PlantNetResponse {
  bestMatch?: string;
  results?: PlantNetResult[];
  predictedOrgans?: Array<{ organ?: string; score?: number }>;
  preferedReferential?: string;
  version?: string;
  remainingIdentificationRequests?: number;
  message?: string;
}

const hasConfiguredPlantNetKey = (): boolean => {
  const key = process.env.PLANTNET_API_KEY?.trim();
  return Boolean(key && key !== 'sua-chave-plantnet-aqui' && key.length > 10);
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  return String(error);
};

const normalizeOrgan = (organ?: string | null): PlantNetOrgan => {
  const normalized = organ?.trim().toLowerCase();
  return PLANTNET_ORGANS.includes(normalized as PlantNetOrgan)
    ? (normalized as PlantNetOrgan)
    : 'auto';
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const readFileWithRetry = async (filePath: string): Promise<Buffer> => {
  let lastError: unknown;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      return fs.readFileSync(filePath);
    } catch (error) {
      lastError = error;
      await wait(120 * (attempt + 1));
    }
  }
  throw lastError;
};

const toPlantNetImage = async (imagePath: string) => {
  const inputBuffer = await readFileWithRetry(imagePath);
  const buffer = await sharp(inputBuffer, { failOn: 'none' })
    .rotate()
    .resize({
      width: 1800,
      height: 1800,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();

  return {
    buffer,
    mimeType: 'image/jpeg',
    filename: `${path.parse(imagePath).name}.jpg`,
  };
};

const buildPlantNetUrl = (project: string): string => {
  const url = new URL(`${PLANTNET_API_URL}/identify/${encodeURIComponent(project)}`);
  url.searchParams.set('api-key', process.env.PLANTNET_API_KEY || '');
  url.searchParams.set('lang', PLANTNET_LANGUAGE);
  url.searchParams.set('nb-results', String(PLANTNET_RESULTS));
  url.searchParams.set('include-related-images', 'false');
  url.searchParams.set('no-reject', 'true');
  return url.toString();
};

const sameOrgans = (left: string[], right: string[]) =>
  left.length === right.length && left.every((organ, index) => organ === right[index]);

const buildOrganAttempts = (imagePaths: string[], organs: string[] = []): PlantNetOrgan[][] => {
  const normalized = imagePaths.map((_imagePath, index) => normalizeOrgan(organs[index]));
  const attempts: PlantNetOrgan[][] = [normalized];

  if (normalized.some((organ) => organ === 'auto')) {
    const leafFallback = normalized.map((organ) => (organ === 'auto' ? 'leaf' : organ));
    if (!sameOrgans(normalized, leafFallback)) attempts.push(leafFallback);
  }

  return attempts;
};

const createResult = (
  response: PlantNetResponse,
  topResult: PlantNetResult,
  biome: string | null,
  project: string,
  organs: string[]
): IdentificationResult => {
  const species = topResult.species;
  const scientificName =
    species.scientificName ||
    response.bestMatch ||
    species.scientificNameWithoutAuthor ||
    'Nao determinado';
  const commonName = species.commonNames?.[0] || species.scientificNameWithoutAuthor || scientificName;
  const family =
    species.family?.scientificName ||
    species.family?.scientificNameWithoutAuthor ||
    'Nao determinada';
  const similarSpecies =
    response.results
      ?.slice(1, 4)
      .map((result) => result.species.scientificName || result.species.scientificNameWithoutAuthor)
      .filter((name): name is string => Boolean(name)) || [];
  const predictedOrgans =
    response.predictedOrgans
      ?.map((item, index) => {
        const scoreText = typeof item.score === 'number' ? ` ${Math.round(item.score * 100)}%` : '';
        return item.organ ? `foto ${index + 1}: ${item.organ}${scoreText}` : null;
      })
      .filter((item): item is string => Boolean(item)) || [];
  const score = Math.round(topResult.score * 100);
  const confidenceNote = score < 35
    ? ' A confianca esta baixa; envie fotos nitidas de folha, flor/fruto e casca para confirmar.'
    : '';

  const sources = [
    'Pl@ntNet API',
    `Projeto Pl@ntNet: ${project}`,
    organs.length ? `Orgaos enviados: ${organs.join(', ')}` : null,
    response.preferedReferential ? `Referencial: ${response.preferedReferential}` : null,
    response.version ? `Modelo Pl@ntNet: ${response.version}` : null,
    typeof response.remainingIdentificationRequests === 'number'
      ? `Requisicoes restantes hoje: ${response.remainingIdentificationRequests}`
      : null,
    topResult.gbif?.id ? `GBIF ID: ${topResult.gbif.id}` : null,
    topResult.powo?.id ? `POWO ID: ${topResult.powo.id}` : null,
  ].filter((source): source is string => Boolean(source));

  return {
    commonName,
    scientificName,
    family,
    category: 'FLORA',
    confidence: score,
    conservationStatus: 'Nao avaliado no retorno do Pl@ntNet',
    iucnCategory: 'NE',
    description:
      `Identificacao botanica sugerida pelo Pl@ntNet com ${score}% de confianca. ` +
      'Use a confirmacao de especialista quando houver impacto legal, ambiental ou produtivo.' +
      confidenceNote,
    characteristics: predictedOrgans.length
      ? `Orgaos previstos pelo Pl@ntNet: ${predictedOrgans.join('; ')}.`
      : 'Identificacao visual baseada na imagem enviada.',
    distribution: biome
      ? `Bioma informado pelo GeoFito: ${biome}.`
      : 'Bioma/localizacao nao usados como contexto nesta identificacao.',
    managementInfo: undefined,
    similarSpecies,
    sources,
  };
};

export class PlantNetService {
  private lastError: string | null = null;

  getStatus(): PlantNetStatus {
    const keyConfigured = hasConfiguredPlantNetKey();
    return {
      provider: 'plantnet',
      project: PLANTNET_PROJECT,
      fallbackProject: PLANTNET_FALLBACK_PROJECT,
      language: PLANTNET_LANGUAGE,
      keyConfigured,
      available: this.lastError ? false : keyConfigured ? null : false,
      lastError: this.lastError,
    };
  }

  async checkConnection(): Promise<PlantNetStatus> {
    if (!hasConfiguredPlantNetKey()) {
      this.lastError = 'PLANTNET_API_KEY ausente ou placeholder';
      return this.getStatus();
    }

    try {
      const url = new URL(`${PLANTNET_API_URL}/projects`);
      url.searchParams.set('api-key', process.env.PLANTNET_API_KEY || '');
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Pl@ntNet respondeu HTTP ${response.status}`);
      this.lastError = null;
      return { ...this.getStatus(), available: true };
    } catch (error) {
      this.lastError = getErrorMessage(error);
      return this.getStatus();
    }
  }

  private async identifyWithProject(
    imagePaths: string[],
    biome: string | null,
    project: string,
    organs: string[] = []
  ): Promise<IdentificationResult> {
    if (!hasConfiguredPlantNetKey()) {
      this.lastError = 'PLANTNET_API_KEY ausente ou placeholder';
      throw new Error(this.lastError);
    }

    if (imagePaths.length === 0) {
      throw new Error('Nenhuma imagem fornecida ao Pl@ntNet');
    }
    if (imagePaths.length > PLANTNET_MAX_IMAGES) {
      throw new Error(`Pl@ntNet aceita no maximo ${PLANTNET_MAX_IMAGES} imagens por identificacao`);
    }

    const form = new FormData();
    const normalizedOrgans = imagePaths.map((_imagePath, index) => normalizeOrgan(organs[index]));
    for (const [index, imagePath] of imagePaths.entries()) {
      const image = await toPlantNetImage(imagePath);
      form.append('images', new Blob([new Uint8Array(image.buffer)], { type: image.mimeType }), image.filename);
      form.append('organs', normalizedOrgans[index]);
    }

    try {
      const response = await fetch(buildPlantNetUrl(project), {
        method: 'POST',
        body: form,
      });
      const data = (await response.json()) as PlantNetResponse;

      if (!response.ok) {
        throw new Error(data.message || `Pl@ntNet respondeu HTTP ${response.status}`);
      }

      const topResult = data.results?.[0];
      if (!topResult) {
        throw new Error('Pl@ntNet nao retornou candidatos de especie');
      }
      if (topResult.score < PLANTNET_MIN_SCORE) {
        throw new Error(`Pl@ntNet retornou score baixo (${topResult.score.toFixed(3)})`);
      }

      this.lastError = null;
      return createResult(data, topResult, biome, project, normalizedOrgans);
    } catch (error) {
      this.lastError = getErrorMessage(error);
      throw error;
    }
  }

  async identifyPlant(imagePaths: string[], biome: string | null, organs: string[] = []): Promise<IdentificationResult> {
    const projects = [PLANTNET_PROJECT, PLANTNET_FALLBACK_PROJECT]
      .filter((project, index, list) => project && list.indexOf(project) === index);
    const organAttempts = buildOrganAttempts(imagePaths, organs);
    const errors: string[] = [];
    let bestResult: IdentificationResult | null = null;

    for (const project of projects) {
      for (const organAttempt of organAttempts) {
        try {
          const result = await this.identifyWithProject(imagePaths, biome, project, organAttempt);
          if (!bestResult || result.confidence > bestResult.confidence) {
            bestResult = result;
          }
          if (result.confidence >= PLANTNET_ACCEPT_SCORE * 100) return result;
        } catch (error) {
          errors.push(`${project}/${organAttempt.join(',')}: ${getErrorMessage(error)}`);
        }
      }
    }

    if (bestResult) return bestResult;

    this.lastError = errors.join(' | ') || 'Pl@ntNet nao retornou resultado';
    throw new Error(this.lastError);
  }
}

export const plantNetService = new PlantNetService();
