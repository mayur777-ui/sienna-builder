import { request } from '../config/network';

export interface ConversationSummary {
  _id: string;
  session_id: string;
  state: { step: string };
  updatedAt: string;
}

export interface MessageDoc {
  _id: string;
  role: 'user' | 'assistant';
  content: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ConversationListFilters {
  from?: string;
  to?: string;
  flowId?: string;
}

export const conversationsApi = {
  list: (projectId: string, filters: ConversationListFilters = {}) => {
    const params: Record<string, string> = {};
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    if (filters.flowId) params.flowId = filters.flowId;

    return request<ConversationSummary[]>({
      url: `/projects/${projectId}/conversations`,
      method: 'GET',
      params,
    });
  },

  getMessages: (projectId: string, sessionId: string) =>
    request<{ conversation: ConversationSummary; messages: MessageDoc[] }>({
      url: `/projects/${projectId}/conversations/${sessionId}/messages`,
      method: 'GET',
    }),

  reset: (projectId: string, sessionId: string) =>
    request<void>({
      url: `/projects/${projectId}/conversations/${sessionId}`,
      method: 'DELETE',
    }),

  reclassify: (projectId: string, sessionId: string, messageId: string, correctedFlowId: string) =>
    request<MessageDoc>({
      url: `/projects/${projectId}/conversations/${sessionId}/messages/${messageId}/reclassify`,
      method: 'POST',
      data: { corrected_flow_id: correctedFlowId },
    }),
};
