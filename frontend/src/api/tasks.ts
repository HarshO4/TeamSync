import { apiClient } from './client';
import type { ActivityLog, Task, TaskComment, TaskLabel, TaskPriority, TaskStatus } from '@/types';

export const tasksApi = {
  listByProject: (
    projectId: string,
    filters?: { status?: TaskStatus; priority?: TaskPriority; assigneeId?: string; q?: string }
  ) => apiClient.get<Task[]>(`/projects/${projectId}/tasks`, { params: filters }).then((r) => r.data),

  listByWorkspace: (workspaceId: string) =>
    apiClient.get<Task[]>(`/workspaces/${workspaceId}/tasks`).then((r) => r.data),

  get: (id: string) => apiClient.get<Task>(`/tasks/${id}`).then((r) => r.data),

  create: (
    projectId: string,
    payload: {
      title: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      assigneeId?: string;
      dueDate?: string;
      labelIds?: string[];
    }
  ) => apiClient.post<Task>(`/projects/${projectId}/tasks`, payload).then((r) => r.data),

  update: (
    id: string,
    payload: {
      title: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      assigneeId?: string | null;
      dueDate?: string | null;
      labelIds?: string[];
    }
  ) => apiClient.put<Task>(`/tasks/${id}`, payload).then((r) => r.data),

  move: (id: string, payload: { status: TaskStatus; position?: number }) =>
    apiClient.patch<Task>(`/tasks/${id}/move`, payload).then((r) => r.data),

  remove: (id: string) => apiClient.delete(`/tasks/${id}`),

  labels: (projectId: string) =>
    apiClient.get<TaskLabel[]>(`/projects/${projectId}/labels`).then((r) => r.data),

  createLabel: (projectId: string, payload: { name: string; color: string }) =>
    apiClient.post<TaskLabel>(`/projects/${projectId}/labels`, payload).then((r) => r.data),

  comments: (taskId: string) =>
    apiClient.get<TaskComment[]>(`/tasks/${taskId}/comments`).then((r) => r.data),

  addComment: (taskId: string, content: string) =>
    apiClient.post<TaskComment>(`/tasks/${taskId}/comments`, { content }).then((r) => r.data),

  activity: (taskId: string) =>
    apiClient.get<ActivityLog[]>(`/tasks/${taskId}/activity`).then((r) => r.data),
};
