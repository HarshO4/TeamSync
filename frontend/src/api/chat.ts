import { apiClient } from './client';
import type { ChannelType, ChatChannel, DirectConversation, Message, PageResponse } from '@/types';

export const chatApi = {
  channels: (workspaceId: string) =>
    apiClient.get<ChatChannel[]>(`/workspaces/${workspaceId}/channels`).then((r) => r.data),

  createChannel: (
    workspaceId: string,
    payload: {
      name: string;
      description?: string;
      type?: ChannelType;
      isPrivate?: boolean;
      projectId?: string;
      memberIds?: string[];
    }
  ) => apiClient.post<ChatChannel>(`/workspaces/${workspaceId}/channels`, payload).then((r) => r.data),

  markChannelRead: (channelId: string) =>
    apiClient.post(`/channels/${channelId}/read`),

  channelMessages: (channelId: string, page = 0, size = 40) =>
    apiClient.get<PageResponse<Message>>(`/channels/${channelId}/messages`, { params: { page, size } }).then((r) => r.data),

  sendChannelMessage: (channelId: string, content: string) =>
    apiClient.post<Message>(`/channels/${channelId}/messages`, { content }).then((r) => r.data),

  directConversations: (workspaceId: string) =>
    apiClient.get<DirectConversation[]>(`/workspaces/${workspaceId}/direct-conversations`).then((r) => r.data),

  createDirectConversation: (workspaceId: string, payload: { participantIds: string[]; title?: string }) =>
    apiClient.post<DirectConversation>(`/workspaces/${workspaceId}/direct-conversations`, payload).then((r) => r.data),

  markDirectRead: (conversationId: string) =>
    apiClient.post(`/direct-conversations/${conversationId}/read`),

  directMessages: (conversationId: string, page = 0, size = 40) =>
    apiClient
      .get<PageResponse<Message>>(`/direct-conversations/${conversationId}/messages`, { params: { page, size } })
      .then((r) => r.data),

  sendDirectMessage: (conversationId: string, content: string) =>
    apiClient.post<Message>(`/direct-conversations/${conversationId}/messages`, { content }).then((r) => r.data),

  editMessage: (messageId: string, content: string) =>
    apiClient.put<Message>(`/messages/${messageId}`, { content }).then((r) => r.data),

  deleteMessage: (messageId: string) =>
    apiClient.delete<Message>(`/messages/${messageId}`).then((r) => r.data),

  markMessageRead: (messageId: string) =>
    apiClient.post<Message>(`/messages/${messageId}/read`).then((r) => r.data),
};
