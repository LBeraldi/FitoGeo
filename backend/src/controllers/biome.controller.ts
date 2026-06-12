import { Request, Response } from 'express';
import { biomeService } from '../services/biome.service';
import { detectLocationFromIp } from '../services/geolocation.service';
import { geoDataService } from '../services/geodata.service';

export const detectBiome = async (req: Request, res: Response): Promise<void> => {
  const { lat, lon } = req.query;

  if (!lat || !lon) {
    res.status(400).json({ error: 'Latitude (lat) e longitude (lon) sao obrigatorios' });
    return;
  }

  const latitude = parseFloat(lat as string);
  const longitude = parseFloat(lon as string);

  if (isNaN(latitude) || isNaN(longitude)) {
    res.status(400).json({ error: 'Coordenadas invalidas' });
    return;
  }

  if (latitude < -34 || latitude > 5 || longitude < -74 || longitude > -28) {
    res.status(400).json({ error: 'Coordenadas fora do territorio brasileiro' });
    return;
  }

  const detection = await geoDataService.detectFromCoordinates(latitude, longitude);

  if (!detection) {
    res.status(404).json({ error: 'Bioma nao identificado para estas coordenadas' });
    return;
  }

  res.json(detection);
};

// Detects biome from the request's IP address (fallback when GPS unavailable)
export const detectBiomeFromIp = async (req: Request, res: Response): Promise<void> => {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (typeof forwarded === 'string' ? forwarded.split(',')[0] : req.socket.remoteAddress) || '127.0.0.1';

  const location = await detectLocationFromIp(ip.trim());

  if (!location) {
    res.status(404).json({ error: 'Nao foi possivel detectar localizacao pelo IP' });
    return;
  }

  const detection = await geoDataService.detectFromCoordinates(location.latitude, location.longitude);

  if (!detection) {
    res.status(404).json({ error: 'Bioma nao identificado para este IP' });
    return;
  }

  res.json({
    ...detection,
    location: { city: location.city, region: location.region, source: 'ip' },
  });
};

export const getAllBiomes = (_req: Request, res: Response): void => {
  const biomes = biomeService.getAllBiomes();
  res.json(biomes);
};

export const getBiomeByName = (req: Request, res: Response): void => {
  const name = String(req.params.name);
  const biome = biomeService.getBiomeByName(decodeURIComponent(name));

  if (!biome) {
    res.status(404).json({ error: 'Bioma nao encontrado' });
    return;
  }

  res.json(biome);
};
