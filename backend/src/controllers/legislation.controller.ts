import { Request, Response } from 'express';
import { legislationService } from '../services/legislation.service';

export const getLegislationByBiome = (req: Request, res: Response): void => {
  const biome = String(req.params.biome);
  const legislation = legislationService.getLegislationByBiome(decodeURIComponent(biome));

  if (!legislation) {
    res.status(404).json({ error: 'Legislação não encontrada para este bioma' });
    return;
  }

  res.json(legislation);
};

export const getAllLegislations = (_req: Request, res: Response): void => {
  const legislations = legislationService.getAllLegislations();
  res.json(legislations);
};

export const getLicensingByState = (req: Request, res: Response): void => {
  const stateCode = String(req.params.stateCode).toUpperCase();
  const licensing = legislationService.getLicensingByState(stateCode);

  if (!licensing) {
    res.status(404).json({ error: 'Mapa de licenciamento nao encontrado para este estado' });
    return;
  }

  res.json(licensing);
};

export const searchLegislation = (req: Request, res: Response): void => {
  const { q, biome } = req.query;

  if (!q) {
    res.status(400).json({ error: 'Parâmetro de busca (q) é obrigatório' });
    return;
  }

  const results = legislationService.searchLegislation(q as string, biome as string | undefined);
  res.json(results);
};
