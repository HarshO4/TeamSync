import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ChatPage } from '@/pages/ChatPage';
import { chatApi } from '@/api/chat';
import { workspacesApi } from '@/api/workspaces';
import { useAuthStore } from '@/store/authStore';

vi.mock('@/api/chat', () => ({
  chatApi: {
    channels: vi.fn(),
    channelMessages: vi.fn(),
    markChannelRead: vi.fn(),
    sendChannelMessage: vi.fn(),
    markMessageRead: vi.fn(),
    createChannel: vi.fn(),
    editMessage: vi.fn(),
    deleteMessage: vi.fn(),
  },
}));

vi.mock('@/api/workspaces', () => ({
  workspacesApi: {
    members: vi.fn(),
  },
}));

describe('ChatPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    useAuthStore.getState().setSession('tok', {
      id: 'u1',
      email: 'alex@teamsync.dev',
      fullName: 'Alex Rivera',
      globalRole: 'MEMBER',
      presence: 'ONLINE',
      createdAt: new Date().toISOString(),
    });
    useAuthStore.getState().setActiveWorkspaceId('ws1');

    vi.mocked(chatApi.channels).mockResolvedValue([
      {
        id: 'ch1',
        workspaceId: 'ws1',
        name: 'general',
        description: 'Workspace chat',
        type: 'WORKSPACE',
        isPrivate: false,
        unreadCount: 0,
        createdAt: new Date().toISOString(),
      },
    ]);
    vi.mocked(workspacesApi.members).mockResolvedValue([]);
    vi.mocked(chatApi.channelMessages).mockResolvedValue({
      content: [
        {
          id: 'm1',
          channelId: 'ch1',
          senderId: 'u2',
          senderName: 'Maya Chen',
          content: 'Hey team!',
          edited: false,
          deleted: false,
          readByUserIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      page: 0,
      size: 40,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });
    vi.mocked(chatApi.markChannelRead).mockResolvedValue({} as never);
    vi.mocked(chatApi.sendChannelMessage).mockResolvedValue({
      id: 'm2',
      channelId: 'ch1',
      senderId: 'u1',
      senderName: 'Alex Rivera',
      content: 'Hello Maya!',
      edited: false,
      deleted: false,
      readByUserIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  it('loads channel history and sends a new message', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ChatPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Hey team!')).toBeInTheDocument();

    const user = userEvent.setup();
    const input = screen.getByPlaceholderText(/message #general/i);
    await user.type(input, 'Hello Maya!');
    await user.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(chatApi.sendChannelMessage).toHaveBeenCalledWith('ch1', 'Hello Maya!');
    });
    expect(await screen.findByText('Hello Maya!')).toBeInTheDocument();
  });
});
