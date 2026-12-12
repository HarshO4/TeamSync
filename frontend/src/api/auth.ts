import { apiClient } from './client';
import type { AuthResponse, User } from '@/types';

export const authApi = {
  register: (payload: { fullName: string; email: string; password: string; jobTitle?: string }) =>
    apiClient.post<AuthResponse>('/auth/register', payload).then((r) => r.data),

  login: (payload: { email: string; password: string }) =>
    apiClient.post<AuthResponse>('/auth/login', payload).then((r) => r.data),

  logout: () => apiClient.post('/auth/logout').then((r) => r.data),

  me: () => apiClient.get<User>('/users/me').then((r) => r.data),

  updateProfile: (payload: { fullName: string; avatarUrl?: string; jobTitle?: string; bio?: string }) =>
    apiClient.put<User>('/users/me', payload).then((r) => r.data),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiClient.put<{ message: string }>('/users/me/password', payload).then((r) => r.data),
};
