import { request } from '../config/network';
import { Flow, FlowInput } from '../../types';

// Allows `input: null` to signal "remove the endpoint/params" on update.
type FlowMutationPayload = Partial<Omit<Flow, 'input'>> & { input?: FlowInput | null };

export interface TriggerTestResult {
  matched: boolean;
  confidence: 'high' | 'medium' | 'low' | 'none';
  reason: string;
}

export interface SaveFlowResult {
  flow: Flow;
  competition_warnings: { flow_id: string; flow_name: string; reason: string }[];
}

export const flowsApi = {
  list: (projectId: string) =>
    request<Flow[]>({ url: `/projects/${projectId}/flows`, method: 'GET' }),

  get: (projectId: string, id: string) =>
    request<Flow>({ url: `/projects/${projectId}/flows/${id}`, method: 'GET' }),

  create: (projectId: string, data: FlowMutationPayload) =>
    request<SaveFlowResult>({ url: `/projects/${projectId}/flows`, method: 'POST', data }),

  update: (projectId: string, id: string, data: FlowMutationPayload) =>
    request<SaveFlowResult>({ url: `/projects/${projectId}/flows/${id}`, method: 'PUT', data }),

  delete: (projectId: string, id: string) =>
    request<void>({ url: `/projects/${projectId}/flows/${id}`, method: 'DELETE' }),

  toggle: (projectId: string, id: string) =>
    request<Flow>({ url: `/projects/${projectId}/flows/${id}/toggle`, method: 'PATCH' }),

  reorder: (projectId: string, ordered_ids: string[]) =>
    request<Flow[]>({
      url: `/projects/${projectId}/flows/reorder`,
      method: 'POST',
      data: { ordered_ids },
    }),

  generateTrigger: (
    projectId: string,
    flowId: string,
    description: string,
    refinements?: { also_when?: string[]; except_when?: string[]; not_confuse_with?: string[] }
  ) =>
    request<{ trigger_prompt: string }>({
      url: `/projects/${projectId}/flows/${flowId}/generate-trigger`,
      method: 'POST',
      data: { description, refinements },
    }),

  testTrigger: (projectId: string, flowId: string, message: string) =>
    request<TriggerTestResult>({
      url: `/projects/${projectId}/flows/${flowId}/test-trigger`,
      method: 'POST',
      data: { message },
    }),

  previewResponse: (projectId: string, prompt: string) =>
    request<{ response: string; error?: string }>({
      url: `/projects/${projectId}/flows/preview-response`,
      method: 'POST',
      data: { prompt },
    }),

  duplicate: (projectId: string, flowId: string) =>
    request<Flow>({
      url: `/projects/${projectId}/flows/${flowId}/duplicate`,
      method: 'POST',
    }),

  stats: (projectId: string) =>
    request<{ flow_id: string; activations: number; errors: number; success_rate: number }[]>({
      url: `/projects/${projectId}/flows/stats`,
      method: 'GET',
    }),
};
