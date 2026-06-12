import { Router } from 'express';
import {
  createSession,
  getSessions,
  getSession,
  sendMessage,
  deleteSession,
} from '../controllers/chat.controller';
import { authenticate } from '../middleware/auth.middleware';
import { upload } from '../middleware/upload.middleware';

const router = Router();

router.use(authenticate);

router.post('/sessions', createSession);
router.get('/sessions', getSessions);
router.get('/sessions/:id', getSession);
router.delete('/sessions/:id', deleteSession);
router.post('/message', upload.single('image'), sendMessage);

export default router;
