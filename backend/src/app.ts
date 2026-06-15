import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';

import authRoutes from './routes/auth.routes';
import identificationRoutes from './routes/identification.routes';
import chatRoutes from './routes/chat.routes';
import biomeRoutes from './routes/biome.routes';
import legislationRoutes from './routes/legislation.routes';
import clientLogRoutes from './routes/client-log.routes';
import { anthropicService } from './services/anthropic.service';
import { identificationEngineService } from './services/identification-engine.service';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const uploadDir = process.env.UPLOAD_DIR || './uploads';
app.use('/uploads', express.static(path.resolve(uploadDir)));

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'GeoFito API',
    version: '1.0.0',
    ai: anthropicService.getStatus(),
    identification: identificationEngineService.getStatus(),
  });
});

app.get('/health/ai', async (_req, res) => {
  const status = await identificationEngineService.checkProviders();
  const available = status.primary.available || status.fallback.available;
  res.status(available ? 200 : 503).json(status);
});

app.use('/api/auth', authRoutes);
app.use('/api/identifications', identificationRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/biomes', biomeRoutes);
app.use('/api/legislation', legislationRoutes);
app.use('/api/client-logs', clientLogRoutes);

app.use(
  (
    err: Error & { code?: string },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('[GeoFito Error]', err.message);

    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: 'Imagem muito grande. Envie uma foto menor ou mais comprimida.',
      });
      return;
    }

    if (err.message?.includes('Formato de imagem')) {
      res.status(400).json({ error: err.message });
      return;
    }

    res.status(500).json({ error: err.message || 'Erro interno do servidor' });
  }
);

app.listen(PORT, () => {
  console.log(`🌱 GeoFito API rodando na porta ${PORT}`);
  console.log(`📡 Health: http://localhost:${PORT}/health`);
});

export default app;
