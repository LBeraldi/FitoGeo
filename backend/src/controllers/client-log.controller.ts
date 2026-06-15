import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';

const MAX_MESSAGE_LENGTH = 2000;
const MAX_STACK_LENGTH = 12000;
const MAX_ROUTE_LENGTH = 300;
const MAX_JSON_LENGTH = 12000;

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

const getUserIdFromToken = async (req: Request): Promise<string | undefined> => {
  const token = req.headers.authorization?.replace('Bearer ', '').trim();
  if (!token || !process.env.JWT_SECRET) return undefined;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as { id?: string };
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

    const log = await prisma.clientErrorLog.create({
      data: {
        userId,
        level,
        source,
        event,
        message,
        stack: truncate(req.body?.stack, MAX_STACK_LENGTH),
        route: truncate(req.body?.route, MAX_ROUTE_LENGTH),
        appVersion: truncate(req.body?.appVersion, 80),
        platform: truncate(req.body?.platform, 80),
        device: toSafeJson(req.body?.device),
        context: toSafeJson(req.body?.context),
        ip: truncate(req.ip || req.socket.remoteAddress, 80),
        userAgent: truncate(req.get('user-agent'), 300),
      },
      select: { id: true },
    });

    console.error(`[ClientLog:${level}] ${event || 'mobile_error'} - ${message}`, {
      id: log.id,
      userId,
      source,
    });

    res.status(201).json({ id: log.id });
  } catch (error) {
    console.error('[ClientLog] Falha ao salvar log', error);
    res.status(500).json({ error: 'Nao foi possivel salvar o log do cliente' });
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

  const logs = await prisma.clientErrorLog.findMany({
    where: {
      ...(level ? { level } : {}),
      ...(userId ? { userId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  res.json({ logs });
};
