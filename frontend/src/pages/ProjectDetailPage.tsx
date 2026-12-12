import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowLeft, Kanban, Pencil, Trash2, UserPlus } from 'lucide-react';
import { projectsApi } from '@/api/projects';
import { workspacesApi } from '@/api/workspaces';
import { tasksApi } from '@/api/tasks';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ProjectRole, ProjectStatus } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { formatDate, formatRelativeTime, PROJECT_STATUS_META, TASK_STATUS_META } from '@/utils/format';

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);

  const [editOpen, setEditOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editStatus, setEditStatus] = useState<ProjectStatus>('ACTIVE');
  const [editStart, setEditStart] = useState('');
  const [editDue, setEditDue] = useState('');
  const [editLead, setEditLead] = useState('');

  const [memberUserId, setMemberUserId] = useState('');
  const [memberRole, setMemberRole] = useState<ProjectRole>('MEMBER');

  const { data: project, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: Boolean(projectId),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['project-members', projectId],
    queryFn: () => projectsApi.members(projectId!),
    enabled: Boolean(projectId),
  });

  const { data: wsMembers = [] } = useQuery({
    queryKey: ['workspace-members', activeWorkspaceId],
    queryFn: () => workspacesApi.members(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: () => tasksApi.listByProject(projectId!),
    enabled: Boolean(projectId),
  });

  const { data: activity = [] } = useQuery({
    queryKey: ['project-activity', projectId],
    queryFn: () => projectsApi.activity(projectId!, 15),
    enabled: Boolean(projectId),
  });

  const openEdit = () => {
    if (!project) return;
    setEditName(project.name);
    setEditDesc(project.description || '');
    setEditStatus(project.status);
    setEditStart(project.startDate || '');
    setEditDue(project.dueDate || '');
    setEditLead(project.leadId || '');
    setEditOpen(true);
  };

  const updateMut = useMutation({
    mutationFn: () =>
      projectsApi.update(projectId!, {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        status: editStatus,
        startDate: editStart || null,
        dueDate: editDue || null,
        leadId: editLead || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setEditOpen(false);
      toast.success('Project updated');
    },
    onError: (err) => toast.error('Update failed', getApiErrorMessage(err)),
  });

  const archiveMut = useMutation({
    mutationFn: () =>
      projectsApi.update(projectId!, {
        name: project!.name,
        description: project!.description || undefined,
        status: 'ARCHIVED',
        startDate: project!.startDate || null,
        dueDate: project!.dueDate || null,
        leadId: project!.leadId || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast.info('Project archived');
    },
    onError: (err) => toast.error('Archive failed', getApiErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: () => projectsApi.remove(projectId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast.success('Project deleted');
      navigate('/projects');
    },
    onError: (err) => toast.error('Delete failed', getApiErrorMessage(err)),
  });

  const addMemberMut = useMutation({
    mutationFn: () => projectsApi.addMember(projectId!, { userId: memberUserId, role: memberRole }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      setAddMemberOpen(false);
      setMemberUserId('');
      toast.success('Member added to project');
    },
    onError: (err) => toast.error('Could not add member', getApiErrorMessage(err)),
  });

  const removeMemberMut = useMutation({
    mutationFn: (userId: string) => projectsApi.removeMember(projectId!, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      toast.info('Member removed from project');
    },
    onError: (err) => toast.error('Could not remove member', getApiErrorMessage(err)),
  });

  if (isLoading || !project) {
    return <Skeleton className="h-64 w-full" />;
  }

  const pct = project.totalTasks > 0 ? Math.round((project.completedTasks / project.totalTasks) * 100) : 0;
  const availableMembers = wsMembers.filter((wm) => !members.some((pm) => pm.userId === wm.userId));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/projects" className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
          <ArrowLeft className="h-3.5 w-3.5" /> Projects
        </Link>
        <span>/</span>
        <span className="font-medium text-slate-900 dark:text-slate-100">{project.projectKey}</span>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">
                {project.projectKey}
              </span>
              <Badge className={PROJECT_STATUS_META[project.status].badgeClass}>
                {PROJECT_STATUS_META[project.status].label}
              </Badge>
            </div>
            <h1 className="mt-2 text-2xl font-bold">{project.name}</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              {project.description || 'No description provided.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-5 text-xs text-slate-500">
              <span>Lead: <strong className="text-slate-800 dark:text-slate-200">{project.leadName || 'Unassigned'}</strong></span>
              <span>Start: <strong>{formatDate(project.startDate)}</strong></span>
              <span>Due: <strong>{formatDate(project.dueDate)}</strong></span>
              <span>Progress: <strong>{project.completedTasks}/{project.totalTasks} ({pct}%)</strong></span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to={`/projects/${project.id}/board`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-700"
            >
              <Kanban className="h-4 w-4" /> Kanban Board
            </Link>
            <Button size="sm" variant="outline" onClick={openEdit}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
            {project.status !== 'ARCHIVED' && (
              <Button size="sm" variant="outline" onClick={() => archiveMut.mutate()} loading={archiveMut.isPending}>
                <Archive className="h-3.5 w-3.5" /> Archive
              </Button>
            )}
            <Button size="sm" variant="danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Project Tasks ({tasks.length})</h2>
            <Link to={`/projects/${project.id}/board`} className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              Manage on board
            </Link>
          </div>
          {tasks.length === 0 ? (
            <EmptyState title="No tasks in this project" description="Open the Kanban board to create tasks." />
          ) : (
            <div className="space-y-2">
              {tasks.slice(0, 8).map((t) => (
                <Link
                  key={t.id}
                  to={`/tasks/${t.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-slate-400">
                      Assignee: {t.assigneeName || 'Unassigned'} • Due {formatDate(t.dueDate)}
                    </p>
                  </div>
                  <Badge className={TASK_STATUS_META[t.status].badgeClass}>
                    {TASK_STATUS_META[t.status].label}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Project Members ({members.length})</h2>
              <Button size="sm" variant="outline" onClick={() => setAddMemberOpen(true)}>
                <UserPlus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
            <div className="space-y-2.5">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar name={m.fullName} src={m.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{m.fullName}</p>
                      <p className="text-[11px] text-slate-400">{m.role}</p>
                    </div>
                  </div>
                  {project.leadId !== m.userId && (
                    <button
                      type="button"
                      onClick={() => removeMemberMut.mutate(m.userId)}
                      className="text-slate-400 hover:text-rose-600"
                      title="Remove member"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Recent Project Activity</h2>
            {activity.length === 0 ? (
              <p className="text-xs text-slate-400">No activity recorded yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {activity.slice(0, 6).map((a) => (
                  <div key={a.id}>
                    <p>
                      <span className="font-semibold">{a.actorName}</span>{' '}
                      <span className="text-slate-500">{a.details || a.action}</span>
                    </p>
                    <p className="text-[11px] text-slate-400">{formatRelativeTime(a.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Project">
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            updateMut.mutate();
          }}
        >
          <Input label="Name" required value={editName} onChange={(e) => setEditName(e.target.value)} />
          <Textarea label="Description" rows={3} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Status" value={editStatus} onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}>
              <option value="PLANNING">Planning</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
            <Select label="Project Lead" value={editLead} onChange={(e) => setEditLead(e.target.value)}>
              <option value="">Unassigned</option>
              {wsMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.fullName}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Start Date" type="date" value={editStart} onChange={(e) => setEditStart(e.target.value)} />
            <Input label="Due Date" type="date" value={editDue} onChange={(e) => setEditDue(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={updateMut.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Member Modal */}
      <Modal open={addMemberOpen} onClose={() => setAddMemberOpen(false)} title="Add Project Member">
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (memberUserId) addMemberMut.mutate();
          }}
        >
          <Select label="Workspace Member" required value={memberUserId} onChange={(e) => setMemberUserId(e.target.value)}>
            <option value="">Select member...</option>
            {availableMembers.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.fullName} ({m.email})
              </option>
            ))}
          </Select>
          <Select label="Role" value={memberRole} onChange={(e) => setMemberRole(e.target.value as ProjectRole)}>
            <option value="MEMBER">Member</option>
            <option value="PROJECT_MANAGER">Project Manager</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddMemberOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={addMemberMut.isPending}>
              Add Member
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMut.mutate()}
        title="Delete Project"
        message={`Delete '${project.name}' and all its tasks? This action cannot be undone.`}
        confirmLabel="Delete Project"
        loading={deleteMut.isPending}
      />
    </div>
  );
}
