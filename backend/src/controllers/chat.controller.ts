import { Response } from 'express';
import path from 'path';
import { AuthRequest } from '../middleware/auth.middleware';
import { anthropicService } from '../services/anthropic.service';
import { prisma } from '../config/database';
import fs from 'fs';

export const createSession = async (req: AuthRequest, res: Response): Promise<void> => {
  const { biome, title } = req.body;

  const session = await prisma.chatSession.create({
    data: {
      userId: req.user!.id,
      biome: biome || null,
      title: title || 'Nova conversa',
    },
  });

  res.status(201).json(session);
};

export const getSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  const sessions = await prisma.chatSession.findMany({
    where: { userId: req.user!.id },
    orderBy: { updatedAt: 'desc' },
    take: 20,
    include: {
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  res.json(sessions);
};

export const getSession = async (req: AuthRequest, res: Response): Promise<void> => {
  const sessionId = String(req.params.id);
  const session = await prisma.chatSession.findFirst({
    where: { id: sessionId, userId: req.user!.id },
    include: {
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Sessão não encontrada' });
    return;
  }

  res.json(session);
};

export const sendMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId, message } = req.body;
  const imagePath = req.file?.path;

  if (!sessionId || !message) {
    res.status(400).json({ error: 'sessionId e message são obrigatórios' });
    return;
  }

  const session = await prisma.chatSession.findFirst({
    where: { id: sessionId, userId: req.user!.id },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });

  if (!session) {
    res.status(404).json({ error: 'Sessão não encontrada' });
    return;
  }

  await prisma.chatMessage.create({
    data: {
      sessionId,
      role: 'user',
      content: message,
      imageUrl: imagePath ? `/uploads/${path.basename(imagePath)}` : null,
    },
  });

  const history = session.messages.map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));
  history.push({ role: 'user', content: message });

  try {
    const reply = await anthropicService.chat(
      history,
      session.biome,
      req.user!.mode,
      imagePath
    );

    const assistantMessage = await prisma.chatMessage.create({
      data: {
        sessionId,
        role: 'assistant',
        content: reply,
      },
    });

    await prisma.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    });

    if (imagePath && fs.existsSync(imagePath)) {
      // Keep image for reference but could clean up here
    }

    res.json({ message: assistantMessage });
  } catch (error) {
    if (imagePath && fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }
    const msg = error instanceof Error ? error.message : 'Erro ao processar mensagem';
    res.status(500).json({ error: msg });
  }
};

export const deleteSession = async (req: AuthRequest, res: Response): Promise<void> => {
  const sessionId = String(req.params.id);
  const session = await prisma.chatSession.findFirst({
    where: { id: sessionId, userId: req.user!.id },
  });

  if (!session) {
    res.status(404).json({ error: 'Sessão não encontrada' });
    return;
  }

  await prisma.chatSession.delete({ where: { id: sessionId } });
  res.status(204).send();
};
