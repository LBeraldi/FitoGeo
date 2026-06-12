import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { randomUUID } from 'crypto';
import { prisma } from '../config/database';

const jwtOptions: SignOptions = {
  expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'],
};

const googleClient = new OAuth2Client();

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  mode: true,
  avatarUrl: true,
  authProvider: true,
  createdAt: true,
} as const;

const getGoogleClientIds = (): string[] => [
  process.env.GOOGLE_WEB_CLIENT_ID,
  process.env.GOOGLE_ANDROID_CLIENT_ID,
  process.env.GOOGLE_IOS_CLIENT_ID,
  process.env.GOOGLE_EXPO_CLIENT_ID,
].map((value) => value?.trim()).filter((value): value is string => Boolean(value));

const signGeoFitoToken = (user: { id: string; email: string }): string =>
  jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET!,
    jwtOptions
  );

export const register = async (req: Request, res: Response): Promise<void> => {
  const { name, email, password, mode } = req.body;

  if (!name || !email || !password) {
    res.status(400).json({ error: 'Nome, email e senha são obrigatórios' });
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'Email já cadastrado' });
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      mode: mode === 'AGRONOMIST' ? 'AGRONOMIST' : 'OWNER',
      authProvider: 'password',
      lastLoginAt: new Date(),
    },
    select: publicUserSelect,
  });

  const token = signGeoFitoToken(user);

  res.status(201).json({ user, token });
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ error: 'Email e senha são obrigatórios' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    res.status(401).json({ error: 'Credenciais inválidas' });
    return;
  }

  const passwordMatch = await bcrypt.compare(password, user.password);
  if (!passwordMatch) {
    res.status(401).json({ error: 'Credenciais inválidas' });
    return;
  }

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
    select: publicUserSelect,
  });

  const token = signGeoFitoToken(updatedUser);

  res.json({
    user: updatedUser,
    token,
  });
};

export const googleLogin = async (req: Request, res: Response): Promise<void> => {
  const { idToken, mode } = req.body as { idToken?: string; mode?: string };

  if (!idToken) {
    res.status(400).json({ error: 'Token do Google não fornecido' });
    return;
  }

  const googleClientIds = getGoogleClientIds();
  if (!googleClientIds.length) {
    res.status(500).json({
      error: 'Login com Google não configurado no backend. Configure GOOGLE_WEB_CLIENT_ID/GOOGLE_ANDROID_CLIENT_ID/GOOGLE_IOS_CLIENT_ID.',
    });
    return;
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: googleClientIds,
    });
    const payload = ticket.getPayload();

    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      res.status(401).json({ error: 'Conta Google sem email verificado' });
      return;
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const displayName = payload.name?.trim() || normalizedEmail.split('@')[0] || 'Usuário GeoFito';
    const avatarUrl = payload.picture || null;

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { googleId: payload.sub },
          { email: normalizedEmail },
        ],
      },
    });

    const user = existingUser
      ? await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            googleId: existingUser.googleId || payload.sub,
            avatarUrl: avatarUrl || existingUser.avatarUrl,
            authProvider: existingUser.authProvider === 'password' ? 'google_linked' : 'google',
            name: existingUser.name || displayName,
            lastLoginAt: new Date(),
          },
          select: publicUserSelect,
        })
      : await prisma.user.create({
          data: {
            email: normalizedEmail,
            name: displayName,
            password: await bcrypt.hash(`google:${payload.sub}:${randomUUID()}`, 12),
            googleId: payload.sub,
            avatarUrl,
            authProvider: 'google',
            mode: mode === 'AGRONOMIST' ? 'AGRONOMIST' : 'OWNER',
            lastLoginAt: new Date(),
          },
          select: publicUserSelect,
        });

    res.json({
      user,
      token: signGeoFitoToken(user),
      isNewUser: !existingUser,
      provider: 'google',
    });
  } catch {
    res.status(401).json({ error: 'Não foi possível validar sua conta Google' });
  }
};

export const getProfile = async (req: Request & { user?: { id: string } }, res: Response): Promise<void> => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true, name: true, email: true, mode: true, createdAt: true,
      avatarUrl: true, authProvider: true, lastLoginAt: true,
      _count: { select: { identifications: true, chatSessions: true, properties: true } },
    },
  });

  if (!user) {
    res.status(404).json({ error: 'Usuário não encontrado' });
    return;
  }

  res.json(user);
};

export const updateProfile = async (req: Request & { user?: { id: string } }, res: Response): Promise<void> => {
  const { name, mode } = req.body;

  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      ...(name && { name }),
      ...(mode && { mode: mode === 'AGRONOMIST' ? 'AGRONOMIST' : 'OWNER' }),
    },
    select: publicUserSelect,
  });

  res.json(user);
};
