import { Router } from 'express';
import {
  getLegislationByBiome,
  getAllLegislations,
  getLicensingByState,
  searchLegislation,
} from '../controllers/legislation.controller';

const router = Router();

router.get('/search', searchLegislation);
router.get('/licensing/:stateCode', getLicensingByState);
router.get('/', getAllLegislations);
router.get('/:biome', getLegislationByBiome);

export default router;
