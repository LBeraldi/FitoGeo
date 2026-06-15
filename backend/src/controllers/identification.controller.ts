import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { identificationEngineService } from '../services/identification-engine.service';
import { prisma } from '../config/database';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const mapIucnToConservationStatus = (category?: string | null) => {
  const normalized = category?.toUpperCase();
  const map: Record<string, string> = {
    LC: 'LEAST_CONCERN',
    NT: 'NEAR_THREATENED',
    VU: 'VULNERABLE',
    EN: 'ENDANGERED',
    CR: 'CRITICALLY_ENDANGERED',
    EW: 'EXTINCT_IN_WILD',
    EX: 'EXTINCT',
    NE: 'NOT_EVALUATED',
  };
  return normalized ? map[normalized] || null : null;
};

const getUploadedImages = (req: AuthRequest): Express.Multer.File[] => {
  const files = req.files;
  if (Array.isArray(files)) return files;
  if (files && typeof files === 'object') {
    return [...(files.images || []), ...(files.image || [])];
  }
  return req.file ? [req.file] : [];
};

const normalizeBodyArray = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string') return [value];
  return [];
};

const normalizeImageSources = (value: unknown, expectedLength: number): string[] => {
  const sources = normalizeBodyArray(value).map((source) => {
    const normalized = source.trim().toLowerCase();
    return normalized === 'camera' || normalized === 'gallery' ? normalized : 'unknown';
  });

  while (sources.length < expectedLength) sources.push('unknown');
  return sources.slice(0, expectedLength);
};

const getLocationPolicy = (params: {
  imageSources: string[];
  latitude?: unknown;
  longitude?: unknown;
  locationSource?: unknown;
}) => {
  const latitude = Number.parseFloat(String(params.latitude ?? ''));
  const longitude = Number.parseFloat(String(params.longitude ?? ''));
  const hasGpsCoordinates =
    params.locationSource === 'gps' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);
  const hasOnlyCameraPhotos =
    params.imageSources.length > 0 &&
    params.imageSources.every((source) => source === 'camera');
  const hasGalleryPhotos = params.imageSources.some((source) => source === 'gallery');
  const hasCameraPhotos = params.imageSources.some((source) => source === 'camera');
  const useLocation = hasOnlyCameraPhotos && hasGpsCoordinates;

  const storedSource = useLocation
    ? 'camera-gps'
    : hasGalleryPhotos && hasCameraPhotos
      ? 'mixed-no-location'
      : hasGalleryPhotos
        ? 'gallery-no-location'
        : hasCameraPhotos
          ? 'camera-no-gps'
          : 'unknown-no-location';

  return {
    useLocation,
    latitude,
    longitude,
    storedSource,
  };
};

const cleanupFiles = (files: Express.Multer.File[]) => {
  for (const file of files) {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
  }
};

const normalizeFeedbackVerdict = (value: unknown): 'confirmed' | 'incorrect' | 'unsure' | null => {
  const verdict = String(value || '').trim().toLowerCase();
  return verdict === 'confirmed' || verdict === 'incorrect' || verdict === 'unsure'
    ? verdict
    : null;
};

const getIdentificationErrorStatus = (message: string): number => {
  const normalized = message.toLowerCase();
  if (
    normalized.includes('imagem') ||
    normalized.includes('jpeg') ||
    normalized.includes('png') ||
    normalized.includes('maximo 5 fotos')
  ) {
    return 400;
  }
  if (
    normalized.includes('pl@ntnet') ||
    normalized.includes('anthropic') ||
    normalized.includes('api_key') ||
    normalized.includes('ia externa')
  ) {
    return 503;
  }
  return 500;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const IDENTIFICATION_SAVE_TIMEOUT_MS = 4000;

const withTimeout = async <T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string
): Promise<T> => {
  let timeout: NodeJS.Timeout | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
};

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

const normalizeUploadedImages = async (files: Express.Multer.File[]) => {
  for (const file of files) {
    const parsed = path.parse(file.path);
    const ext = parsed.ext.toLowerCase();
    const targetPath = ext === '.jpg' || ext === '.jpeg'
      ? file.path
      : path.join(parsed.dir, `${parsed.name}.jpg`);
    const tempPath = path.join(parsed.dir, `${parsed.name}-${Date.now()}.tmp`);

    let jpegBuffer: Buffer;
    try {
      const inputBuffer = await readFileWithRetry(file.path);
      jpegBuffer = await sharp(inputBuffer, { failOn: 'none' })
        .rotate()
        .resize({
          width: 2200,
          height: 2200,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .jpeg({ quality: 88, mozjpeg: true })
        .toBuffer();
    } catch {
      throw new Error('Nao foi possivel converter a imagem para JPEG. Tente tirar a foto novamente pelo app ou selecione uma imagem JPEG/PNG.');
    }

    try {
      fs.writeFileSync(tempPath, jpegBuffer);
      if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
      fs.renameSync(tempPath, targetPath);
    } catch {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      throw new Error('Nao foi possivel salvar a imagem processada. Tente novamente.');
    }

    file.path = targetPath;
    file.filename = path.basename(targetPath);
    file.mimetype = 'image/jpeg';
  }
};

export const identifySpecies = async (req: AuthRequest, res: Response): Promise<void> => {
  const imageFiles = getUploadedImages(req);

  if (imageFiles.length === 0) {
    res.status(400).json({ error: 'Imagem nao fornecida' });
    return;
  }

  if (imageFiles.length > 5) {
    cleanupFiles(imageFiles);
    res.status(400).json({ error: 'Envie no maximo 5 fotos da mesma especie' });
    return;
  }

  const { latitude, longitude, biome, propertyId, stateCode, stateName, locationSource } = req.body;
  const organs = normalizeBodyArray(req.body.organs);
  const imageSources = normalizeImageSources(req.body.imageSources, imageFiles.length);
  const locationPolicy = getLocationPolicy({ imageSources, latitude, longitude, locationSource });
  const biomeForAnalysis = locationPolicy.useLocation && biome ? String(biome) : null;
  const userMode = req.user?.mode || 'OWNER';

  try {
    await normalizeUploadedImages(imageFiles);

    const result = await identificationEngineService.identifySpecies({
      imagePaths: imageFiles.map((file) => file.path),
      organs,
      biome: biomeForAnalysis,
      userMode,
    });

    const imageUrls = imageFiles.map((file) => `/uploads/${path.basename(file.path)}`);
    const conservationStatus = mapIucnToConservationStatus(result.iucnCategory) as any;
    const identificationData = {
      imageUrl: imageUrls[0],
      imageUrls,
      imageSources,
      latitude: locationPolicy.useLocation ? locationPolicy.latitude : null,
      longitude: locationPolicy.useLocation ? locationPolicy.longitude : null,
      stateCode: locationPolicy.useLocation ? stateCode || null : null,
      stateName: locationPolicy.useLocation ? stateName || null : null,
      locationSource: locationPolicy.storedSource,
      locationUsed: locationPolicy.useLocation,
      biome: biomeForAnalysis,
      commonName: result.commonName,
      scientificName: result.scientificName,
      family: result.family || null,
      category: result.category,
      confidence: result.confidence,
      conservationStatus,
      iucnCategory: result.iucnCategory || null,
      description: result.description,
      characteristics: result.characteristics,
      distribution: result.distribution,
      managementInfo: result.managementInfo || null,
      similarSpecies: result.similarSpecies,
      sources: result.sources,
      propertyId: propertyId || null,
    };

    let identification: Record<string, unknown> = {
      id: null,
      userId: req.user?.id || null,
      ...identificationData,
      createdAt: new Date().toISOString(),
    };
    let saved = false;
    let saveError: string | null = null;

    if (req.user?.id) {
      try {
        const savePromise = prisma.identification.create({
          data: {
            userId: req.user.id,
            ...identificationData,
          },
        });

        identification = await withTimeout(
          savePromise,
          IDENTIFICATION_SAVE_TIMEOUT_MS,
          'Salvamento no historico demorou demais'
        );
        saved = true;
      } catch (error) {
        saveError = error instanceof Error ? error.message : 'Nao foi possivel salvar no historico';
        console.error('[Identification] Analysis completed, but saving failed:', error);
      }
    }

    res.status(201).json({
      identification,
      result,
      meta: {
        imageSources,
        locationUsed: locationPolicy.useLocation,
        locationSource: locationPolicy.storedSource,
        saved,
        temporary: !saved,
        saveError,
      },
    });
  } catch (error) {
    cleanupFiles(imageFiles);
    const message = error instanceof Error ? error.message : 'Erro interno ao processar identificacao';
    res.status(getIdentificationErrorStatus(message)).json({ error: message });
  }
};

export const getIdentifications = async (req: AuthRequest, res: Response): Promise<void> => {
  const { page = '1', limit = '20', biome, category } = req.query;
  const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

  const where: Record<string, unknown> = { userId: req.user!.id };
  if (biome) where.biome = biome;
  if (category) where.category = category;

  const [identifications, total] = await Promise.all([
    prisma.identification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: parseInt(limit as string),
      include: { property: { select: { name: true } } },
    }),
    prisma.identification.count({ where }),
  ]);

  res.json({
    identifications,
    pagination: {
      page: parseInt(page as string),
      limit: parseInt(limit as string),
      total,
      pages: Math.ceil(total / parseInt(limit as string)),
    },
  });
};

export const getIdentificationById = async (req: AuthRequest, res: Response): Promise<void> => {
  const identificationId = String(req.params.id);
  const identification = await prisma.identification.findFirst({
    where: { id: identificationId, userId: req.user!.id },
    include: {
      property: { select: { name: true, biome: true } },
      feedbacks: {
        where: { userId: req.user!.id },
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!identification) {
    res.status(404).json({ error: 'Identificacao nao encontrada' });
    return;
  }

  res.json(identification);
};

export const submitIdentificationFeedback = async (req: AuthRequest, res: Response): Promise<void> => {
  const identificationId = String(req.params.id);
  const verdict = normalizeFeedbackVerdict(req.body.verdict);

  if (!verdict) {
    res.status(400).json({ error: 'Informe se a identificacao foi confirmada, incorreta ou incerta.' });
    return;
  }

  const identification = await prisma.identification.findFirst({
    where: { id: identificationId, userId: req.user!.id },
    select: { id: true },
  });

  if (!identification) {
    res.status(404).json({ error: 'Identificacao nao encontrada' });
    return;
  }

  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 80) : null;
  const notes = typeof req.body.notes === 'string' ? req.body.notes.trim().slice(0, 1000) : null;

  const feedback = await prisma.identificationFeedback.create({
    data: {
      identificationId,
      userId: req.user!.id,
      verdict,
      reason: reason || null,
      notes: notes || null,
    },
  });

  res.status(201).json({ feedback });
};

export const deleteIdentification = async (req: AuthRequest, res: Response): Promise<void> => {
  const identificationId = String(req.params.id);
  const identification = await prisma.identification.findFirst({
    where: { id: identificationId, userId: req.user!.id },
  });

  if (!identification) {
    res.status(404).json({ error: 'Identificacao nao encontrada' });
    return;
  }

  await prisma.identification.delete({ where: { id: identificationId } });
  res.status(204).send();
};
