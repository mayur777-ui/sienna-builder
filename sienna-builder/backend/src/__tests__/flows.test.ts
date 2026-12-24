import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { createFlowSchema, updateFlowSchema } from '../modules/flows/flows.schema';

const mockStats = vi.fn((_req, res) => res.json({ route: 'stats' }));
const mockGet = vi.fn((_req, res) => res.json({ route: 'get' }));

vi.mock('../modules/flows/flows.controller', () => ({
  list: vi.fn((_req, res) => res.json([])),
  create: vi.fn((_req, res) => res.status(201).json({})),
  reorder: vi.fn((_req, res) => res.json({})),
  previewResponse: vi.fn((_req, res) => res.json({})),
  stats: (req: express.Request, res: express.Response) => mockStats(req, res),
  get: (req: express.Request, res: express.Response) => mockGet(req, res),
  update: vi.fn((_req, res) => res.json({})),
  remove: vi.fn((_req, res) => res.status(204).end()),
  toggle: vi.fn((_req, res) => res.json({})),
  duplicate: vi.fn((_req, res) => res.json({})),
  generateTrigger: vi.fn((_req, res) => res.json({})),
  testTrigger: vi.fn((_req, res) => res.json({})),
}));

import flowRoutes from '../modules/flows/flows.routes';

describe('Flows Routes & Schema', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('routes GET /api/projects/:projectId/flows/stats to stats controller, not /:id', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/projects/:projectId/flows', flowRoutes);

    const statsRes = await request(app).get('/api/projects/proj-123/flows/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toEqual({ route: 'stats' });
    expect(mockStats).toHaveBeenCalledTimes(1);
    expect(mockGet).not.toHaveBeenCalled();

    const getRes = await request(app).get('/api/projects/proj-123/flows/flow-456');
    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({ route: 'get' });
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('createFlowSchema and updateFlowSchema preserve source, static_value, and missing_message', () => {
    const parsedCreate = createFlowSchema.parse({
      name: 'Order Status',
      description: 'Check order status',
      input: {
        endpoint_id: 'ep-1',
        param_mapping: [
          {
            param_name: 'order_id',
            field_label: 'Order ID',
            required: true,
            type: 'string',
            source: 'user_input',
            missing_message: 'Please provide your order ID.',
          },
          {
            param_name: 'channel',
            field_label: 'Channel',
            required: false,
            type: 'string',
            source: 'static',
            static_value: 'web',
          },
        ],
      },
    });

    expect(parsedCreate.input?.param_mapping[0]).toMatchObject({
      param_name: 'order_id',
      source: 'user_input',
      missing_message: 'Please provide your order ID.',
    });
    expect(parsedCreate.input?.param_mapping[1]).toMatchObject({
      param_name: 'channel',
      source: 'static',
      static_value: 'web',
    });

    const parsedUpdate = updateFlowSchema.parse({
      input: {
        endpoint_id: 'ep-1',
        param_mapping: [
          {
            param_name: 'token',
            field_label: 'Token',
            source: 'context',
            static_value: 'unused',
            missing_message: 'Missing token',
          },
        ],
      },
    });

    expect(parsedUpdate.input?.param_mapping[0]).toMatchObject({
      source: 'context',
      static_value: 'unused',
      missing_message: 'Missing token',
      required: true,
      type: 'string',
    });
  });

  it('createFlowSchema rejects invalid param_mapping source', () => {
    const result = createFlowSchema.safeParse({
      name: 'Bad Flow',
      description: 'Invalid source test',
      input: {
        endpoint_id: 'ep-1',
        param_mapping: [
          {
            param_name: 'x',
            field_label: 'X',
            source: 'invalid_source',
          },
        ],
      },
    });

    expect(result.success).toBe(false);
  });
});
