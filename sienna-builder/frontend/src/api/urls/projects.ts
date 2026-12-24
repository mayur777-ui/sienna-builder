import { request } from '../config/network';
import { Project, ExternalEndpoint } from '../../types';

export const projectsApi = {
  list: () => request<Project[]>({ url: '/projects', method: 'GET' }),

  get: (id: string) => request<Project>({ url: `/projects/${id}`, method: 'GET' }),

  create: (data: Partial<Project>) =>
    request<Project>({ url: '/projects', method: 'POST', data }),

  update: (id: string, data: Partial<Project>) =>
    request<Project>({ url: `/projects/${id}`, method: 'PUT', data }),

  delete: (id: string) =>
    request<void>({ url: `/projects/${id}`, method: 'DELETE' }),

  testConnection: (id: string) =>
    request<{ ok: boolean; response: string }>({
      url: `/projects/${id}/test-connection`,
      method: 'POST',
    }),

  // Endpoints (nested under a project)
  addEndpoint: (id: string, data: Partial<ExternalEndpoint>) =>
    request<Project>({ url: `/projects/${id}/endpoints`, method: 'POST', data }),

  updateEndpoint: (id: string, endpointId: string, data: Partial<ExternalEndpoint>) =>
    request<Project>({ url: `/projects/${id}/endpoints/${endpointId}`, method: 'PUT', data }),

  deleteEndpoint: (id: string, endpointId: string) =>
    request<Project>({ url: `/projects/${id}/endpoints/${endpointId}`, method: 'DELETE' }),

  // null clears the default endpoint; a string sets it.
  setDefaultEndpoint: (id: string, endpointId: string | null) =>
    request<Project>({ url: `/projects/${id}`, method: 'PUT', data: { default_endpoint_id: endpointId } }),
};
