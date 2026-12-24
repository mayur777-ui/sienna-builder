import { request } from '../config/network';
import { ChatResponse } from '../../types';

export interface SendMessageDto {
  project_id: string;
  session_id: string;
  message: string;
}

export interface GreetingDto {
  project_id: string;
  session_id: string;
}

export const chatApi = {
  send: (data: SendMessageDto) =>
    request<ChatResponse>({ url: '/chat', method: 'POST', data }),

  greeting: (data: GreetingDto) =>
    request<ChatResponse>({ url: '/chat/greeting', method: 'POST', data }),
};
