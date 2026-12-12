import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Plus } from 'lucide-react';
import { projectsApi } from '@/api/projects';
import { workspacesApi } from '@/api/workspaces';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ProjectStatus } from '@/types';
import { Badge, Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { formatDate, PROJECT_STATUS_META } from '@/utils/format';

const STATUS_FILTERS: Array<{ value: '' | ProjectStatus; label: string }> = [
  { value: '', label: 'All' },
  { value: 'PLANNING', label: 'Planning' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ARCHIVED', label: 'Archived' },
];

export function ProjectsPage() {
  const queryClient = useQueryClient();
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);

  const [statusFilter, setStatusFilter] = useState<'' | ProjectStatus>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [projectKey, setProjectKey] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('ACTIVE');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [leadId, setLeadId] = useState('');

  const { data: workspace } = useQuery({
    queryKey: ['workspace', activeWorkspaceId],
    queryFn: () => workspacesApi.get(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects', activeWorkspaceId, statusFilter],
    queryFn: () =>
      projectsApi.listByWorkspace(activeWorkspaceId!, statusFilter || undefined),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members', activeWorkspaceId],
    queryFn: () => workspacesApi.members(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const canCreate =
    workspace?.currentUserRole === 'WORKSPACE_ADMIN' ||
    workspace?.currentUserRole === 'PROJECT_MANAGER';

  const createMut = useMutation({
    mutationFn: () =>
      projectsApi.create(activeWorkspaceId!, {
        name: name.trim(),
        projectKey: projectKey.trim().toUpperCase(),
        description: description.trim() || undefined,
        status,
        startDate: startDate || undefined,
        dueDate: dueDate || undefined,
        leadId: leadId || undefined,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', activeWorkspaceId] });
      queryClient.invalidateQueries({ queryKey: ['channels', activeWorkspaceId] });
      setModalOpen(false);
      setName('');
      setProjectKey('');
      setDescription('');
      setStartDate('');
      setDueDate('');
      setLeadId('');
      toast.success('Project created', `${created.name} (${created.projectKey}) is ready.`);
    },
    onError: (err) => toast.error('Could not create project', getApiErrorMessage(err)),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMut.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organize initiatives, assign leads, and track delivery progress
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> New Project
          </Button>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => setStatusFilter(item.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === item.value
                ? 'bg-brand-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="No projects found"
          description="Create a project to organize Kanban tasks and team discussions."
          action={
            canCreate ? (
              <Button size="sm" onClick={() => setModalOpen(true)}>
                Create Project
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const pct = p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
            return (
              <Link key={p.id} to={`/projects/${p.id}`}>
                <Card className="flex h-full flex-col justify-between p-5 transition-shadow hover:shadow-md">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {p.projectKey}
                      </span>
                      <Badge className={PROJECT_STATUS_META[p.status].badgeClass}>
                        {PROJECT_STATUS_META[p.status].label}
                      </Badge>
                    </div>
                    <h2 className="mt-3 text-base font-semibold">{p.name}</h2>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {p.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-slate-500">Progress</span>
                        <span className="font-semibold">{pct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Lead: {p.leadName || 'Unassigned'}</span>
                      <span>Due: {formatDate(p.dueDate)}</span>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Project"
        description="Creates the project and an associated project chat channel."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Project Name"
                placeholder="Platform Core v2"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <Input
              label="Key"
              placeholder="CORE"
              required
              maxLength={10}
              value={projectKey}
              onChange={(e) => setProjectKey(e.target.value.toUpperCase())}
            />
          </div>
          <Textarea
            label="Description"
            rows={3}
            placeholder="Describe project objectives and deliverables..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
              <option value="PLANNING">Planning</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
            </Select>
            <Select label="Project Lead" value={leadId} onChange={(e) => setLeadId(e.target.value)}>
              <option value="">Current User</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.fullName}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Input label="Due Date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMut.isPending}>
              Create Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
