import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { KanbanBoardPage } from '@/pages/KanbanBoardPage';
import { projectsApi } from '@/api/projects';
import { tasksApi } from '@/api/tasks';
import { workspacesApi } from '@/api/workspaces';
import { useAuthStore } from '@/store/authStore';

vi.mock('@/api/projects', () => ({
  projectsApi: {
    listByWorkspace: vi.fn(),
  },
}));

vi.mock('@/api/tasks', () => ({
  tasksApi: {
    listByProject: vi.fn(),
    labels: vi.fn(),
    move: vi.fn(),
    create: vi.fn(),
    createLabel: vi.fn(),
  },
}));

vi.mock('@/api/workspaces', () => ({
  workspacesApi: {
    members: vi.fn(),
  },
}));

describe('KanbanBoardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().setSession('tok', {
      id: 'u1',
      email: 'alex@teamsync.dev',
      fullName: 'Alex Rivera',
      globalRole: 'MEMBER',
      presence: 'ONLINE',
      createdAt: new Date().toISOString(),
    });
    useAuthStore.getState().setActiveWorkspaceId('ws1');

    vi.mocked(projectsApi.listByWorkspace).mockResolvedValue([
      {
        id: 'p1',
        workspaceId: 'ws1',
        name: 'Platform Core',
        projectKey: 'CORE',
        status: 'ACTIVE',
        totalTasks: 1,
        completedTasks: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);
    vi.mocked(tasksApi.listByProject).mockResolvedValue([
      {
        id: 't1',
        projectId: 'p1',
        projectName: 'Platform Core',
        projectKey: 'CORE',
        title: 'Implement STOMP client',
        status: 'TODO',
        priority: 'HIGH',
        position: 0,
        reporterId: 'u1',
        reporterName: 'Alex Rivera',
        labels: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);
    vi.mocked(tasksApi.labels).mockResolvedValue([]);
    vi.mocked(workspacesApi.members).mockResolvedValue([]);
    vi.mocked(tasksApi.move).mockResolvedValue({
      id: 't1',
      projectId: 'p1',
      projectName: 'Platform Core',
      projectKey: 'CORE',
      title: 'Implement STOMP client',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      position: 0,
      reporterId: 'u1',
      reporterName: 'Alex Rivera',
      labels: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  it('renders task columns and moves task status', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <KanbanBoardPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Implement STOMP client')).toBeInTheDocument();

    const user = userEvent.setup();
    const statusSelect = screen.getByLabelText(/move implement stomp client status/i);
    await user.selectOptions(statusSelect, 'IN_PROGRESS');

    await waitFor(() => {
      expect(tasksApi.move).toHaveBeenCalledWith('t1', { status: 'IN_PROGRESS' });
    });
  });
});
