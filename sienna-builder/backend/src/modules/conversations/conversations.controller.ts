import { Request, Response } from 'express';
import * as service from './conversations.service';

export async function list(req: Request, res: Response): Promise<void> {
  const filters: service.ConversationFilters = {};
  if (req.query.from) filters.from = new Date(req.query.from as string);
  if (req.query.to) filters.to = new Date(req.query.to as string);
  if (req.query.flowId) filters.flowId = req.query.flowId as string;

  const conversations = await service.listConversations(req.params.projectId, filters);
  res.json(conversations);
}

export async function getMessages(req: Request, res: Response): Promise<void> {
  const result = await service.getMessages(req.params.projectId, req.params.sessionId);
  res.json(result);
}

export async function reset(req: Request, res: Response): Promise<void> {
  await service.resetConversation(req.params.projectId, req.params.sessionId);
  res.status(204).end();
}

export async function reclassify(req: Request, res: Response): Promise<void> {
  const message = await service.reclassifyMessage(
    req.params.projectId,
    req.params.sessionId,
    req.params.messageId,
    req.body.corrected_flow_id as string
  );
  res.json(message);
}
