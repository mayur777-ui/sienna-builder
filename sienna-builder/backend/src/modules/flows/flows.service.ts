import mongoose from 'mongoose';
import { Flow } from '../../models/Flow';
import { Project } from '../../models/Project';
import { Message } from '../../models/Message';
import { Conversation } from '../../models/Conversation';
import { AppError } from '../../shared/errors/AppError';
import {
  generateTriggerPrompt,
  testTrigger,
  TriggerTestResult,
  checkCompetition,
  CompetitionResult,
  TriggerRefinements,
  generateFlowResponse,
} from '../../services/aiService';
import { CreateFlowDto, UpdateFlowDto } from './flows.schema';

export interface CompetitionWarning {
  flow_id: string;
  flow_name: string;
  reason: string;
}

export interface SaveFlowResult {
  flow: ReturnType<typeof Flow.prototype.toObject>;
  competition_warnings: CompetitionWarning[];
}

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export async function listFlows(projectId: string) {
  return Flow.find({ project_id: projectId }).sort({ priority: 1, createdAt: 1 });
}

export async function getFlow(projectId: string, flowId: string) {
  const flow = await Flow.findOne({ _id: flowId, project_id: projectId });
  if (!flow) throw new AppError('Flow not found', 404, 'FLOW_NOT_FOUND');
  return flow;
}

export async function createFlow(projectId: string, dto: CreateFlowDto): Promise<SaveFlowResult> {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  // input: null (no endpoint) → omit on create so the flow has no input at all.
  const { input, ...rest } = dto;
  const flow = await Flow.create({ ...rest, ...(input ? { input } : {}), project_id: projectId });

  // Phase 3: competition check
  const competition_warnings = await runCompetitionCheck(
    flow._id.toString(),
    projectId,
    project.ai_config
  );

  return { flow: flow.toObject(), competition_warnings };
}

export async function updateFlow(
  projectId: string,
  flowId: string,
  dto: UpdateFlowDto
): Promise<SaveFlowResult> {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  // input: null means "remove the endpoint/params" → $unset (Mongoose omits undefined).
  const { input, ...rest } = dto;
  const update: Record<string, unknown> = { ...rest };
  if (input !== undefined) {
    if (input === null) {
      update.$unset = { input: '' };
    } else {
      update.input = input;
    }
  }

  const flow = await Flow.findOneAndUpdate(
    { _id: flowId, project_id: projectId },
    update,
    { new: true, runValidators: true }
  );
  if (!flow) throw new AppError('Flow not found', 404, 'FLOW_NOT_FOUND');

  const competition_warnings = await runCompetitionCheck(flowId, projectId, project.ai_config);

  return { flow: flow.toObject(), competition_warnings };
}

export async function deleteFlow(projectId: string, flowId: string) {
  const flow = await Flow.findOneAndDelete({ _id: flowId, project_id: projectId });
  if (!flow) throw new AppError('Flow not found', 404, 'FLOW_NOT_FOUND');
}

export async function toggleFlow(projectId: string, flowId: string) {
  const flow = await Flow.findOne({ _id: flowId, project_id: projectId });
  if (!flow) throw new AppError('Flow not found', 404, 'FLOW_NOT_FOUND');

  flow.active = !flow.active;
  await flow.save();
  return flow;
}

export async function reorderFlows(projectId: string, orderedIds: string[]) {
  const updates = orderedIds.map((id, index) =>
    Flow.findOneAndUpdate(
      { _id: id, project_id: projectId },
      { priority: index },
      { new: true }
    )
  );
  await Promise.all(updates);
  return Flow.find({ project_id: projectId }).sort({ priority: 1 });
}

// ─── Duplicate ───────────────────────────────────────────────────────────────

// Recursively strip Mongoose-internal fields (_id, __v, timestamps) so a duplicated
// document doesn't reuse stale identifiers — including embedded subdoc ids — on re-create.
function sanitizeForDuplicate<T>(value: T): T {
  if (Array.isArray(value)) return value.map(sanitizeForDuplicate) as unknown as T;
  if (value && typeof value === 'object') {
    const { _id, __v, createdAt, updatedAt, ...rest } = value as Record<string, unknown>;
    void _id; void __v; void createdAt; void updatedAt;
    return Object.fromEntries(
      Object.entries(rest).map(([k, v]) => [k, sanitizeForDuplicate(v)])
    ) as unknown as T;
  }
  return value;
}

export async function duplicateFlow(projectId: string, flowId: string) {
  const flow = await Flow.findOne({ _id: flowId, project_id: projectId });
  if (!flow) throw new AppError('Flow not found', 404, 'FLOW_NOT_FOUND');

  const copy = sanitizeForDuplicate(flow.toObject()) as unknown as Record<string, unknown>;
  copy.name = `${flow.name} (copia)`;
  copy.active = false;
  copy.priority = (flow.priority ?? 0) + 100;

  return Flow.create(copy);
}

// ─── Per-flow stats ───────────────────────────────────────────────────────────

export async function getFlowsStats(projectId: string) {
  const convIds = await Conversation.find({ project_id: projectId }).distinct('_id');

  const stats = await Message.aggregate([
    {
      $match: {
        conversation_id: { $in: convIds },
        'metadata.matched_flow_id': { $exists: true, $ne: null },
      },
    },
    {
      $group: {
        _id: '$metadata.matched_flow_id',
        activations: { $sum: 1 },
        errors: { $sum: { $cond: [{ $ifNull: ['$metadata.error', false] }, 1, 0] } },
      },
    },
  ]);

  return stats.map((s) => ({
    flow_id: s._id?.toString() ?? '',
    activations: s.activations,
    errors: s.errors,
    success_rate: s.activations > 0 ? Math.round(((s.activations - s.errors) / s.activations) * 100) : 0,
  }));
}

// ─── Phase 2: AI features ────────────────────────────────────────────────────

export async function generateTrigger(
  projectId: string,
  flowId: string,
  description: string,
  refinements?: TriggerRefinements
): Promise<string> {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  const flow = await Flow.findOne({ _id: flowId, project_id: projectId });
  if (!flow) throw new AppError('Flow not found', 404, 'FLOW_NOT_FOUND');

  const otherFlows = await Flow.find({
    project_id: projectId,
    _id: { $ne: flowId },
    active: true,
  });

  return generateTriggerPrompt(flow.name, description, otherFlows, project.ai_config, refinements);
}

export async function testFlowTrigger(
  projectId: string,
  flowId: string,
  message: string
): Promise<TriggerTestResult> {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  const flow = await Flow.findOne({ _id: flowId, project_id: projectId });
  if (!flow) throw new AppError('Flow not found', 404, 'FLOW_NOT_FOUND');

  const allFlows = await Flow.find({ project_id: projectId, active: true });

  return testTrigger(message, flow, allFlows, project.ai_config);
}

/**
 * Preview an AI-generated flow response from a prompt that has already been
 * Mustache-rendered with sample data by the caller. Used by the Templates step
 * "Previsualizar" button in AI mode so authors can test the prompt without
 * sending a chat message. Never throws — returns { error } on failure.
 */
export async function previewResponse(
  projectId: string,
  prompt: string
): Promise<{ response: string; error?: string }> {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  try {
    const response = await generateFlowResponse(prompt, project.ai_config);
    return { response, error: response ? undefined : 'The AI did not return any content' };
  } catch (err) {
    return {
      response: '',
      error: `Failed to generate response: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// ─── Phase 3: Competition check ───────────────────────────────────────────────

async function runCompetitionCheck(
  flowId: string,
  projectId: string,
  aiConfig: import('../../models/Project').IAiConfig
): Promise<CompetitionWarning[]> {
  const savedFlow = await Flow.findById(flowId);
  if (!savedFlow) return [];

  const otherFlows = await Flow.find({
    project_id: projectId,
    _id: { $ne: flowId },
    active: true,
  });

  if (otherFlows.length === 0) return [];

  const results = await Promise.allSettled(
    otherFlows.map((other) => checkCompetition(savedFlow, other, aiConfig))
  );

  const warnings: CompetitionWarning[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.compete) {
      warnings.push({
        flow_id: otherFlows[i]._id.toString(),
        flow_name: otherFlows[i].name,
        reason: r.value.reason,
      });
    }
  });

  return warnings;
}
