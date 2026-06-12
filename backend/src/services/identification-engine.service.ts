import type { IdentificationResult } from './anthropic.service';
import { anthropicService } from './anthropic.service';
import { plantNetService } from './plantnet.service';

interface IdentifyInput {
  imagePaths: string[];
  organs?: string[];
  biome: string | null;
  userMode: string;
}

export class IdentificationEngineService {
  getStatus() {
    return {
      strategy: 'plantnet-first',
      primary: plantNetService.getStatus(),
      fallback: anthropicService.getStatus(),
    };
  }

  async checkProviders() {
    const [plantnet, anthropic] = await Promise.all([
      plantNetService.checkConnection(),
      anthropicService.checkConnection(),
    ]);

    return {
      strategy: 'plantnet-first',
      primary: plantnet,
      fallback: anthropic,
    };
  }

  async identifySpecies(input: IdentifyInput): Promise<IdentificationResult> {
    try {
      return await plantNetService.identifyPlant(input.imagePaths, input.biome, input.organs);
    } catch (primaryError) {
      const fallbackStatus = anthropicService.getStatus();
      if (!fallbackStatus.keyConfigured) {
        const message = primaryError instanceof Error ? primaryError.message : String(primaryError);
        throw new Error(`Pl@ntNet falhou na identificacao: ${message}`);
      }
      return anthropicService.identifySpecies(input.imagePaths, input.biome, input.userMode);
    }
  }
}

export const identificationEngineService = new IdentificationEngineService();
