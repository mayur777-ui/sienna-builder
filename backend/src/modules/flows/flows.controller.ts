import { Request, Response } from 'express';
import * as service from './flows.service';
import { CreateFlowDto, UpdateFlowDto } from './flows.schema';

export async function list(req: Request, res: Response): Promise<void> {
  const flows = await service.listFlows(req.params.projectId);
  res.json(flows);
}

export async function get(req: Request, res: Response): Promise<void> {
  const flow = await service.getFlow(req.params.projectId, req.params.id);
  res.json(flow);
}

export async function create(
  req: Request<{ projectId: string }, object, CreateFlowDto>,
  res: Response
): Promise<void> {
  const result = await service.createFlow(req.params.projectId, req.body);
  res.status(201).json(result);
}

export async function update(
  req: Request<{ projectId: string; id: string }, object, UpdateFlowDto>,
  res: Response
): Promise<void> {
  const result = await service.updateFlow(req.params.projectId, req.params.id, req.body);
  res.json(result);
}

export async function remove(req: Request, res: Response): Promise<void> {
  await service.deleteFlow(req.params.projectId, req.params.id);
  res.status(204).end();
}

export async function toggle(req: Request, res: Response): Promise<void> {
  const flow = await service.toggleFlow(req.params.projectId, req.params.id);
  res.json(flow);
}

export async function reorder(req: Request, res: Response): Promise<void> {
  const flows = await service.reorderFlows(req.params.projectId, req.body.ordered_ids);
  res.json(flows);
}

export async function duplicate(req: Request, res: Response): Promise<void> {
  const flow = await service.duplicateFlow(req.params.projectId, req.params.id);
  res.status(201).json(flow);
}

export async function stats(req: Request, res: Response): Promise<void> {
  const data = await service.getFlowsStats(req.params.projectId);
  res.json(data);
}

export async function generateTrigger(req: Request, res: Response): Promise<void> {
  const trigger = await service.generateTrigger(
    req.params.projectId,
    req.params.id,
    req.body.description,
    req.body.refinements
  );
  res.json({ trigger_prompt: trigger });
}

export async function testTrigger(req: Request, res: Response): Promise<void> {
  const result = await service.testFlowTrigger(
    req.params.projectId,
    req.params.id,
    req.body.message
  );
  res.json(result);
}

export async function previewResponse(req: Request, res: Response): Promise<void> {
  const result = await service.previewResponse(req.params.projectId, req.body.prompt);
  res.json(result);
}
