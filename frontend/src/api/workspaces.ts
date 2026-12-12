import { apiClient } from './client';
import type {
  ActivityLog,
  DashboardData,
  SearchResult,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceRole,
} from '@/types';

export const workspacesApi = {
  list: () => apiClient.get<Workspace[]>('/workspaces').then((r) => r.data),

  get: (id: string) => apiClient.get<Workspace>(`/workspaces/${id}`).then((r) => r.data),

  create: (payload: { name: string; description?: string }) =>
    apiClient.post<Workspace>('/workspaces', payload).then((r) => r.data),

  update: (id: string, payload: { name: string; description?: string }) =>
    apiClient.put<Workspace>(`/workspaces/${id}`, payload).then((r) => r.data),

  remove: (id: string) => apiClient.delete(`/workspaces/${id}`),

  members: (id: string) => apiClient.get<WorkspaceMember[]>(`/workspaces/${id}/members`).then((r) => r.data),

  updateMemberRole: (workspaceId: string, userId: string, role: WorkspaceRole) =>
    apiClient.patch<WorkspaceMember>(`/workspaces/${workspaceId}/members/${userId}/role`, { role }).then((r) => r.data),

  removeMember: (workspaceId: string, userId: string) =>
    apiClient.delete(`/workspaces/${workspaceId}/members/${userId}`),

  createInvitation: (workspaceId: string, payload: { email?: string; role: WorkspaceRole }) =>
    apiClient.post<WorkspaceInvitation>(`/workspaces/${workspaceId}/invitations`, payload).then((r) => r.data),

  invitations: (workspaceId: string) =>
    apiClient.get<WorkspaceInvitation[]>(`/workspaces/${workspaceId}/invitations`).then((r) => r.data),

  revokeInvitation: (workspaceId: string, invitationId: string) =>
    apiClient.delete(`/workspaces/${workspaceId}/invitations/${invitationId}`),

  myInvitations: () => apiClient.get<WorkspaceInvitation[]>('/invitations/me').then((r) => r.data),

  acceptInvitation: (inviteCode: string) =>
    apiClient.post<Workspace>('/invitations/accept', { inviteCode }).then((r) => r.data),

  dashboard: (workspaceId: string) =>
    apiClient.get<DashboardData>(`/workspaces/${workspaceId}/dashboard`).then((r) => r.data),

  activity: (workspaceId: string, limit = 25) =>
    apiClient.get<ActivityLog[]>(`/workspaces/${workspaceId}/activity`, { params: { limit } }).then((r) => r.data),

  search: (workspaceId: string, q: string) =>
    apiClient.get<SearchResult>(`/workspaces/${workspaceId}/search`, { params: { q } }).then((r) => r.data),
};
