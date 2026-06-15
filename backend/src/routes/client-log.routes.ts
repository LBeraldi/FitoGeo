import { Router } from 'express';
import { createClientErrorLog, getClientErrorLogs } from '../controllers/client-log.controller';

const router = Router();

router.post('/', createClientErrorLog);
router.get('/', getClientErrorLogs);

export default router;
