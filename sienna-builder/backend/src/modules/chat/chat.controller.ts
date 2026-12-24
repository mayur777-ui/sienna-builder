import { Request, Response } from 'express';
import { handleMessage, getGreeting } from './chat.service';
import { ChatRequest, GreetingRequest } from './chat.schema';

export async function chat(req: Request<object, object, ChatRequest>, res: Response): Promise<void> {
  const { project_id, session_id, message } = req.body;
  const result = await handleMessage(project_id, session_id, message);
  res.json(result);
}

export async function greeting(
  req: Request<object, object, GreetingRequest>,
  res: Response
): Promise<void> {
  const { project_id, session_id } = req.body;
  const result = await getGreeting(project_id, session_id);
  res.json(result);
}
