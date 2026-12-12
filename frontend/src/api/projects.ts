import { apiClient } from './client';
import type { ActivityLog, Project, ProjectMember, ProjectRole, ProjectStatus } from '@/types';

export const projectsApi = {
  listByWorkspace: (workspaceId: string, status?: ProjectStatus) =>
    apiClient.get<Project[]>(`/workspaces/${workspaceId}/projects`, { params: { status } }).then((r) => r.data),

  get: (id: string) => apiClient.get<Project>(`/projects/${id}`).then((r) => r.data),

  create: (
    workspaceId: string,
    payload: {
      name: string;
      projectKey: string;
      description?: string;
      status?: ProjectStatus;
      startDate?: string;
      dueDate?: string;
      leadId?: string;
    }
  ) => apiClient.post<Project>(`/workspaces/${workspaceId}/projects`, payload).then((r) => r.data),

  update: (
    id: string,
    payload: {
      name: string;
      description?: string;
      status?: ProjectStatus;
      startDate?: string | null;
      dueDate?: string | null;
      leadId?: string | null;
    }
  ) => apiClient.put<Project>(`/projects/${id}`, payload).then((r) => r.data),

  remove: (id: string) => apiClient.delete(`/projects/${id}`),

  members: (id: string) => apiClient.get<ProjectMember[]>(`/projects/${id}/members`).then((r) => r.data),

  addMember: (id: string, payload: { userId: string; role: ProjectRole }) =>
    apiClient.post<ProjectMember>(`/projects/${id}/members`, payload).then((r) => r.data),

  removeMember: (projectId: string, userId: string) =>
    apiClient.delete(`/projects/${projectId}/members/${userId}`),

  activity: (id: string, limit = 20) =>
    apiClient.get<ActivityLog[]>(`/projects/${id}/activity`, { params: { limit } }).then((r) => r.data),
};
