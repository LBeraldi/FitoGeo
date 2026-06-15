import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';

const MAX_MESSAGE_LENGTH = 2000;
const MAX_STACK_LENGTH = 12000;
const MAX_ROUTE_LENGTH = 300;
const MAX_JSON_LENGTH = 12000;
const EXPOSE_CLIENT_LOG_ERRORS =
  process.env.NODE_ENV !== 'production' || process.env.CLIENT_LOG_EXPOSE_ERRORS === 'true';

let ensureClientLogTablePromise: Promise<void> | undefined;

const ensureClientLogTable = async (): Promise<void> => {
  if (!ensureClientLogTablePromise) {
    ensureClientLogTablePromise = (async () => {
      const statements = [
        `CREATE TABLE IF NOT EXISTS "client_error_logs" (
          "id" TEXT NOT NULL,
          "userId" TEXT,
          "level" TEXT NOT NULL DEFAULT 'error',
          "source" TEXT NOT NULL DEFAULT 'mobile',
          "event" TEXT,
          "message" TEXT NOT NULL,
          "stack" TEXT,
          "route" TEXT,
          "appVersion" TEXT,
          "platform" TEXT,
          "device" JSONB,
          "context" JSONB,
          "ip" TEXT,
          "userAgent" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "client_error_logs_pkey" PRIMARY KEY ("id")
        )`,
        `CREATE INDEX IF NOT EXISTS "client_error_logs_createdAt_idx" ON "client_error_logs"("createdAt")`,
        `CREATE INDEX IF NOT EXISTS "client_error_logs_userId_idx" ON "client_error_logs"("userId")`,
        `CREATE INDEX IF NOT EXISTS "client_error_logs_level_idx" ON "client_error_logs"("level")`,
        `DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'client_error_logs_userId_fkey'
          ) THEN
            ALTER TABLE "client_error_logs"
            ADD CONSTRAINT "client_error_logs_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
          END IF;
        END $$`,
      ];

      for (const statement of statements) {
        await prisma.$executeRawUnsafe(statement);
      }
    })().catch((error) => {
      ensureClientLogTablePromise = undefined;
      throw error;
    });
  }

  await ensureClientLogTablePromise;
};

const truncate = (value: unknown, maxLength: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength)}...` : trimmed;
};

const toSafeJson = (value: unknown): Prisma.InputJsonValue | undefined => {
  if (value === undefined || value === null) return undefined;

  try {
    const serialized = JSON.stringify(value);
    if (!serialized) return undefined;

    if (serialized.length > MAX_JSON_LENGTH) {
      return {
        truncated: true,
        preview: serialized.slice(0, MAX_JSON_LENGTH),
      };
    }

    return JSON.parse(serialized) as Prisma.InputJsonValue;
  } catch {
    return {
      unserializable: true,
      preview: String(value).slice(0, MAX_JSON_LENGTH),
    };
  }
};

const stringifyJson = (value: Prisma.InputJsonValue | undefined): string | null => {
  if (value === undefined) return null;
  return JSON.stringify(value);
};

const getUserIdFromToken = async (req: Request): Promise<string | undefined> => {
  const token = req.headers.authorization?.replace('Bearer ', '').trim();
  if (!token || !process.env.JWT_SECRET) return undefined;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as {
      id?: string;
    };
    if (!decoded.id) return undefined;

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true },
    });

    return user?.id;
  } catch {
    return undefined;
  }
};

export const createClientErrorLog = async (req: Request, res: Response): Promise<void> => {
  try {
    await ensureClientLogTable();

    const message = truncate(req.body?.message, MAX_MESSAGE_LENGTH);
    if (!message) {
      res.status(400).json({ error: 'Mensagem do erro nao informada' });
      return;
    }

    const userId = await getUserIdFromToken(req);
    const level = truncate(req.body?.level, 30) || 'error';
    const source = truncate(req.body?.source, 50) || 'mobile';
    const event = truncate(req.body?.event, 120);
    const logId = randomUUID();

    await prisma.$executeRawUnsafe(
      `INSERT INTO "client_error_logs" (
        "id", "userId", "level", "source", "event", "message", "stack", "route",
        "appVersion", "platform", "device", "context", "ip", "userAgent"
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11::jsonb, $12::jsonb, $13, $14
      )`,
      logId,
      userId || null,
      level,
      source,
      event || null,
      message,
      truncate(req.body?.stack, MAX_STACK_LENGTH) || null,
      truncate(req.body?.route, MAX_ROUTE_LENGTH) || null,
      truncate(req.body?.appVersion, 80) || null,
      truncate(req.body?.platform, 80) || null,
      stringifyJson(toSafeJson(req.body?.device)),
      stringifyJson(toSafeJson(req.body?.context)),
      truncate(req.ip || req.socket.remoteAddress, 80) || null,
      truncate(req.get('user-agent'), 300) || null
    );

    console.error(`[ClientLog:${level}] ${event || 'mobile_error'} - ${message}`, {
      id: logId,
      userId,
      source,
    });

    res.status(201).json({ id: logId });
  } catch (error) {
    console.error('[ClientLog] Falha ao salvar log', {
      error,
      payload: req.body,
      userAgent: req.get('user-agent'),
      ip: req.ip || req.socket.remoteAddress,
    });
    const detail = error instanceof Error ? error.message : String(error);
    res.status(500).json({
      error: 'Nao foi possivel salvar o log do cliente',
      ...(EXPOSE_CLIENT_LOG_ERRORS
        ? {
            detail: detail.slice(0, 800),
            code: (error as { code?: string })?.code,
          }
        : {}),
    });
  }
};

export const getClientErrorLogs = async (req: Request, res: Response): Promise<void> => {
  const configuredToken = process.env.CLIENT_LOG_ACCESS_TOKEN?.trim();
  const providedToken = String(req.get('x-log-access-token') || req.query.token || '').trim();

  if (!configuredToken && process.env.NODE_ENV === 'production') {
    res.status(403).json({
      error: 'Consulta de logs nao configurada. Defina CLIENT_LOG_ACCESS_TOKEN no backend.',
    });
    return;
  }

  if (configuredToken && providedToken !== configuredToken) {
    res.status(401).json({ error: 'Token de consulta de logs invalido' });
    return;
  }

  const rawLimit = Number(req.query.limit || 50);
  const take = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 50, 1), 200);
  const level = truncate(req.query.level, 30);
  const userId = truncate(req.query.userId, 80);

  await ensureClientLogTable();

  const params: unknown[] = [];
  const filters: string[] = [];

  if (level) {
    params.push(level);
    filters.push(`l."level" = $${params.length}`);
  }

  if (userId) {
    params.push(userId);
    filters.push(`l."userId" = $${params.length}`);
  }

  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const logs = await prisma.$queryRawUnsafe(
    `SELECT
      l.*,
      CASE WHEN u."id" IS NULL THEN NULL ELSE jsonb_build_object(
        'id', u."id",
        'name', u."name",
        'email', u."email"
      ) END AS "user"
    FROM "client_error_logs" l
    LEFT JOIN "users" u ON u."id" = l."userId"
    ${where}
    ORDER BY l."createdAt" DESC
    LIMIT ${take}`,
    ...params
  );

  res.json({ logs });
};
