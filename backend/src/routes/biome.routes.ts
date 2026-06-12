import { Router } from 'express';
import { detectBiome, detectBiomeFromIp, getAllBiomes, getBiomeByName } from '../controllers/biome.controller';

const router = Router();

router.get('/detect', detectBiome);
router.get('/detect-ip', detectBiomeFromIp);
router.get('/', getAllBiomes);
router.get('/:name', getBiomeByName);

export default router;
