import mongoose from 'mongoose';
import { Project } from '../../models/Project';
import { Flow } from '../../models/Flow';
import { Conversation } from '../../models/Conversation';
import { Message } from '../../models/Message';
import { AppError } from '../../shared/errors/AppError';
import { testConnection } from '../../services/aiService';
import { discoverEndpointFields, DiscoverOptions } from '../../services/discoverService';
import { computeSuggestions, Suggestion } from '../../services/aiService';
import { CreateProjectDto, UpdateProjectDto } from './projects.schema';

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export async function listProjects() {
  return Project.find().select('-ai_config.api_key').sort({ createdAt: -1 });
}

export async function getProject(id: string) {
  const project = await Project.findById(id);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  return project;
}

export async function createProject(dto: CreateProjectDto) {
  return Project.create(dto);
}

export async function updateProject(id: string, dto: UpdateProjectDto) {
  // default_endpoint_id needs special handling: null clears it (Mongoose omits
  // undefined, so we translate null into an explicit $unset).
  const { default_endpoint_id, ...rest } = dto;
  const update: Record<string, unknown> = { ...rest };
  if (default_endpoint_id !== undefined) {
    if (default_endpoint_id === null) {
      update.$unset = { default_endpoint_id: '' };
    } else {
      update.default_endpoint_id = default_endpoint_id;
    }
  }

  const project = await Project.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  return project;
}

export async function deleteProject(id: string) {
  const project = await Project.findByIdAndDelete(id);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  const convIds = await Conversation.find({ project_id: id }).distinct('_id');
  await Promise.all([
    Message.deleteMany({ conversation_id: { $in: convIds } }),
    Conversation.deleteMany({ project_id: id }),
    Flow.deleteMany({ project_id: id }),
  ]);
}

export async function testProjectConnection(id: string) {
  const project = await Project.findById(id);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  const response = await testConnection(project.ai_config);
  return { ok: true, response };
}

// ─── Endpoints ────────────────────────────────────────────────────────────────

export async function addEndpoint(projectId: string, endpointDto: Record<string, unknown>) {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  // Apply default values and validation
  const endpoint: Record<string, unknown> = { ...endpointDto };

  // POST always defaults to category='request'
  if (endpoint.method === 'POST') {
    endpoint.category = endpoint.category ?? 'request';
  }

  // GET requires category to be specified
  if (endpoint.method === 'GET' && !endpoint.category) {
    throw new AppError(
      'For GET endpoints, you must specify the category (request or response)',
      400,
      'MISSING_CATEGORY'
    );
  }

  // GET + request requires params_type
  if (endpoint.method === 'GET' && endpoint.category === 'request' && !endpoint.params_type) {
    throw new AppError(
      'For GET endpoints of type request, you must specify the parameter type (query or path)',
      400,
      'MISSING_PARAMS_TYPE'
    );
  }

  project.external_endpoints.push(endpoint as never);
  await project.save();
  return project;
}

export async function updateEndpoint(projectId: string, endpointId: string, dto: Record<string, unknown>) {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  const ep = project.external_endpoints.find((e) => e._id.toString() === endpointId);
  if (!ep) throw new AppError('Endpoint not found', 404, 'ENDPOINT_NOT_FOUND');

  // Apply validation for updated values
  const updatedEndpoint = { ...ep, ...dto };

  // POST always defaults to category='request'
  if (updatedEndpoint.method === 'POST') {
    updatedEndpoint.category = updatedEndpoint.category ?? 'request';
  }

  // GET requires category to be specified
  if (updatedEndpoint.method === 'GET' && !updatedEndpoint.category) {
    throw new AppError(
      'For GET endpoints, you must specify the category (request or response)',
      400,
      'MISSING_CATEGORY'
    );
  }

  // GET + request requires params_type
  if (updatedEndpoint.method === 'GET' && updatedEndpoint.category === 'request' && !updatedEndpoint.params_type) {
    throw new AppError(
      'For GET endpoints of type request, you must specify the parameter type (query or path)',
      400,
      'MISSING_PARAMS_TYPE'
    );
  }

  Object.assign(ep, dto);
  await project.save();
  return project;
}

export async function deleteEndpoint(projectId: string, endpointId: string) {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  const idx = project.external_endpoints.findIndex((e) => e._id.toString() === endpointId);
  if (idx === -1) throw new AppError('Endpoint not found', 404, 'ENDPOINT_NOT_FOUND');
  project.external_endpoints.splice(idx, 1);
  await project.save();
  return project;
}

// ─── Phase 2: Discover endpoint fields ───────────────────────────────────────

export async function discoverEndpoint(
  projectId: string,
  endpointId: string,
  opts: { method?: 'GET' | 'POST'; body?: Record<string, unknown> } = {}
) {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  const ep = project.external_endpoints.find((e) => e._id.toString() === endpointId);
  if (!ep) throw new AppError('Endpoint not found', 404, 'ENDPOINT_NOT_FOUND');

  const headers = ep.headers as Record<string, string>;
  const discoverOpts: DiscoverOptions = {
    url: ep.url,
    method: opts.method ?? (ep.method as 'GET' | 'POST'),
    headers,
    body: opts.body,
  };

  const fields = await discoverEndpointFields(discoverOpts);
  return { fields };
}

// ─── Phase 2: Dashboard metrics ───────────────────────────────────────────────

export async function getDashboard(projectId: string) {
  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('Invalid project ID', 400, 'VALIDATION_ERROR');
  }
  const projectObjId = new mongoose.Types.ObjectId(projectId);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const convIds = await Conversation.find({ project_id: projectId }).distinct('_id');

  const [totalConversations, todayConversations, totalMessages, activeFlows, flowStats, recent] =
    await Promise.all([
      Conversation.countDocuments({ project_id: projectId }),
      Conversation.countDocuments({ project_id: projectId, createdAt: { $gte: today } }),
      Message.countDocuments({ conversation_id: { $in: convIds } }),
      Flow.countDocuments({ project_id: projectId, active: true }),
      Message.aggregate([
        {
          $match: {
            conversation_id: { $in: convIds },
            'metadata.matched_flow_id': { $exists: true, $ne: null },
          },
        },
        {
          $group: {
            _id: '$metadata.matched_flow_id',
            name: { $first: '$metadata.matched_flow_name' },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 1 },
      ]),
      Conversation.find({ project_id: projectId })
        .sort({ updatedAt: -1 })
        .limit(5)
        .lean(),
    ]);

  // avoid TS unused-var error
  void projectObjId;

  return {
    total_conversations: totalConversations,
    today_conversations: todayConversations,
    total_messages: totalMessages,
    active_flows: activeFlows,
    most_active_flow: flowStats[0] ?? null,
    recent_conversations: recent,
  };
}

// ─── Phase 3: Suggestions ─────────────────────────────────────────────────────

export async function getSuggestions(projectId: string): Promise<Suggestion[]> {
  const convIds = await Conversation.find({ project_id: projectId }).distinct('_id');

  const [stuckCount, totalConversations, flowErrorStats, unhandledCount] = await Promise.all([
    Conversation.countDocuments({ project_id: projectId, 'state.step': 'collecting_params' }),
    Conversation.countDocuments({ project_id: projectId }),
    Message.aggregate([
      {
        $match: {
          conversation_id: { $in: convIds },
          'metadata.matched_flow_id': { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: '$metadata.matched_flow_id',
          flow_name: { $first: '$metadata.matched_flow_name' },
          total_count: { $sum: 1 },
          error_count: {
            $sum: { $cond: [{ $ifNull: ['$metadata.error', false] }, 1, 0] },
          },
        },
      },
    ]),
    Message.countDocuments({
      conversation_id: { $in: convIds },
      role: 'assistant',
      content: { $regex: 'could not understand|No pude entender', $options: 'i' },
    }),
  ]);

  const flowErrors = flowErrorStats.map((s) => ({
    flow_id: s._id?.toString() ?? '',
    flow_name: s.flow_name ?? 'Unknown',
    error_count: s.error_count,
    total_count: s.total_count,
  }));

  return computeSuggestions({ stuckCount, unhandledCount, totalConversations, flowErrors });
}

// ─── Phase 3: Export / Import ────────────────────────────────────────────────

export async function exportProject(id: string) {
  const project = await Project.findById(id).lean();
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  const flows = await Flow.find({ project_id: id }).lean();

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { api_key: _key, ...aiConfigWithoutKey } = project.ai_config;

  return {
    version: '1.0',
    exported_at: new Date().toISOString(),
    project: { ...project, ai_config: aiConfigWithoutKey, _id: undefined },
    flows: flows.map((f) => ({ ...f, _id: undefined, project_id: undefined })),
  };
}

export async function importProject(data: {
  project: Record<string, unknown>;
  flows: Record<string, unknown>[];
}) {
  const { project: projectData, flows: flowsData } = data;

  const importedAiConfig = (projectData.ai_config as Record<string, unknown>) ?? {};
  const newProject = await Project.create({
    ...projectData,
    ai_config: {
      ...importedAiConfig,
      api_key:
        typeof importedAiConfig.api_key === 'string' && importedAiConfig.api_key.trim()
          ? importedAiConfig.api_key
          : 'CONFIGURE_API_KEY',
    },
    _id: undefined,
    createdAt: undefined,
    updatedAt: undefined,
  });

  // Build endpoint ID mapping (old → new)
  const endpointIdMap = new Map<string, string>();
  const oldEndpoints = (projectData.external_endpoints as { _id?: string }[]) ?? [];
  oldEndpoints.forEach((ep, i) => {
    if (ep._id && newProject.external_endpoints[i]) {
      endpointIdMap.set(ep._id.toString(), newProject.external_endpoints[i]._id.toString());
    }
  });

  for (const flowData of flowsData) {
    const flow: Record<string, unknown> = { ...flowData, project_id: newProject._id, _id: undefined };
    const input = flow.input as { endpoint_id?: string } | undefined;
    if (input?.endpoint_id) {
      input.endpoint_id = endpointIdMap.get(input.endpoint_id) ?? input.endpoint_id;
    }
    await Flow.create(flow);
  }

  return newProject;
}
