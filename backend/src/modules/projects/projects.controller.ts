import { Request, Response } from 'express';
import * as service from './projects.service';
import { CreateProjectDto, UpdateProjectDto } from './projects.schema';

export async function list(_req: Request, res: Response): Promise<void> {
  const projects = await service.listProjects();
  res.json(projects);
}

export async function get(req: Request, res: Response): Promise<void> {
  const project = await service.getProject(req.params.id);
  res.json(project);
}

export async function create(
  req: Request<object, object, CreateProjectDto>,
  res: Response
): Promise<void> {
  const project = await service.createProject(req.body);
  res.status(201).json(project);
}

export async function update(
  req: Request<{ id: string }, object, UpdateProjectDto>,
  res: Response
): Promise<void> {
  const project = await service.updateProject(req.params.id, req.body);
  res.json(project);
}

export async function remove(req: Request, res: Response): Promise<void> {
  await service.deleteProject(req.params.id);
  res.status(204).end();
}

export async function testConnection(req: Request, res: Response): Promise<void> {
  const result = await service.testProjectConnection(req.params.id);
  res.json(result);
}

export async function addEndpoint(req: Request, res: Response): Promise<void> {
  const project = await service.addEndpoint(req.params.id, req.body);
  res.status(201).json(project);
}

export async function updateEndpoint(req: Request, res: Response): Promise<void> {
  const project = await service.updateEndpoint(req.params.id, req.params.endpointId, req.body);
  res.json(project);
}

export async function deleteEndpoint(req: Request, res: Response): Promise<void> {
  const project = await service.deleteEndpoint(req.params.id, req.params.endpointId);
  res.json(project);
}

export async function discoverEndpoint(req: Request, res: Response): Promise<void> {
  const result = await service.discoverEndpoint(req.params.id, req.params.endpointId, {
    method: (req.query.method as 'GET' | 'POST') ?? 'GET',
    body: req.body as Record<string, unknown>,
  });
  res.json(result);
}

export async function dashboard(req: Request, res: Response): Promise<void> {
  const data = await service.getDashboard(req.params.id);
  res.json(data);
}

export async function suggestions(req: Request, res: Response): Promise<void> {
  const data = await service.getSuggestions(req.params.id);
  res.json(data);
}

export async function exportProject(req: Request, res: Response): Promise<void> {
  const data = await service.exportProject(req.params.id);
  res.json(data);
}

export async function importProject(req: Request, res: Response): Promise<void> {
  const project = await service.importProject(
    req.body as { project: Record<string, unknown>; flows: Record<string, unknown>[] }
  );
  res.status(201).json(project);
}
