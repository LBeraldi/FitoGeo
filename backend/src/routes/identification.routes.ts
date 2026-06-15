import { Router } from 'express';
import {
  identifySpecies,
  getIdentifications,
  getIdentificationById,
  submitIdentificationFeedback,
  deleteIdentification,
} from '../controllers/identification.controller';
import { authenticate, authenticateOptional } from '../middleware/auth.middleware';
import { upload } from '../middleware/upload.middleware';

const router = Router();

router.post(
  '/',
  authenticateOptional,
  upload.fields([
    { name: 'images', maxCount: 5 },
    { name: 'image', maxCount: 1 },
  ]),
  identifySpecies
);

router.use(authenticate);

router.get('/', getIdentifications);
router.post('/:id/feedback', submitIdentificationFeedback);
router.get('/:id', getIdentificationById);
router.delete('/:id', deleteIdentification);

export default router;
