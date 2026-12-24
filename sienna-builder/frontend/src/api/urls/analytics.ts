import { request } from '../config/network';
import { DiscoveredField } from './endpoints';

export interface DashboardData {
  total_conversations: number;
  today_conversations: number;
  total_messages: number;
  active_flows: number;
  most_active_flow: { _id: string; name: string; count: number } | null;
  recent_conversations: {
    _id: string;
    session_id: string;
    state: { step: string };
    updatedAt: string;
  }[];
}

export interface Suggestion {
  type: string;
  flow_id?: string;
  flow_name?: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
}

export const analyticsApi = {
  dashboard: (projectId: string) =>
    request<DashboardData>({ url: `/projects/${projectId}/dashboard`, method: 'GET' }),

  suggestions: (projectId: string) =>
    request<Suggestion[]>({ url: `/projects/${projectId}/suggestions`, method: 'GET' }),

  exportProject: (projectId: string) =>
    request<Record<string, unknown>>({ url: `/projects/${projectId}/export`, method: 'GET' }),

  importProject: (data: Record<string, unknown>) =>
    request<{ _id: string; name: string }>({ url: '/projects/import', method: 'POST', data }),

  discoverEndpoint: (projectId: string, endpointId: string, opts: { method?: string; body?: unknown } = {}) =>
    request<{ fields: DiscoveredField[] }>({
      url: `/projects/${projectId}/endpoints/${endpointId}/discover`,
      method: 'POST',
      data: opts.body ?? {},
      params: opts.method ? { method: opts.method } : undefined,
    }),
};
