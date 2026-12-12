import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, FolderKanban, MessageSquare, Users } from 'lucide-react';
import { workspacesApi } from '@/api/workspaces';
import { projectsApi } from '@/api/projects';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import { Badge, Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { formatRelativeTime, PROJECT_STATUS_META } from '@/utils/format';

export function WorkspaceOverviewPage() {
  const queryClient = useQueryClient();
  const { activeWorkspaceId, setActiveWorkspaceId } = useAuthStore();

  const { data: workspace, isLoading } = useQuery({
    queryKey: ['workspace', activeWorkspaceId],
    queryFn: () => workspacesApi.get(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', activeWorkspaceId],
    queryFn: () => projectsApi.listByWorkspace(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: activity = [] } = useQuery({
    queryKey: ['workspace-activity', activeWorkspaceId],
    queryFn: () => workspacesApi.activity(activeWorkspaceId!, 15),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: myInvitations = [] } = useQuery({
    queryKey: ['my-invitations'],
    queryFn: workspacesApi.myInvitations,
  });

  const acceptMut = useMutation({
    mutationFn: (code: string) => workspacesApi.acceptInvitation(code),
    onSuccess: (joined) => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      queryClient.invalidateQueries({ queryKey: ['my-invitations'] });
      setActiveWorkspaceId(joined.id);
      toast.success('Joined workspace', `Switched to ${joined.name}`);
    },
    onError: (err) => toast.error('Could not accept invitation', getApiErrorMessage(err)),
  });

  if (isLoading || !workspace) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600/10 text-brand-600 dark:bg-brand-500/20 dark:text-brand-400">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold">{workspace.name}</h1>
                <Badge className="bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                  {workspace.currentUserRole}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {workspace.description || 'Collaborative team workspace'}
              </p>
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {workspace.memberCount} members
                </span>
                <span className="flex items-center gap-1">
                  <FolderKanban className="h-3.5 w-3.5" /> {workspace.projectCount} projects
                </span>
                <span>Slug: {workspace.slug}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/chat"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Open Chat
            </Link>
            <Link
              to="/settings/workspace"
              className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-700"
            >
              Workspace Settings
            </Link>
          </div>
        </div>
      </Card>

      {myInvitations.length > 0 && (
        <Card className="border-brand-200 bg-brand-50/40 p-5 dark:border-brand-900 dark:bg-brand-950/20">
          <h2 className="text-sm font-semibold">Pending Workspace Invitations for You</h2>
          <div className="mt-3 space-y-2">
            {myInvitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-xs dark:bg-slate-900"
              >
                <div className="text-xs">
                  <p className="font-semibold">{inv.workspaceName}</p>
                  <p className="text-slate-500">
                    Invited by {inv.createdByName} as {inv.role}
                  </p>
                </div>
                <Button size="sm" onClick={() => acceptMut.mutate(inv.inviteCode)} loading={acceptMut.isPending}>
                  Accept Invitation
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Projects in {workspace.name}</h2>
            <Link to="/projects" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              View all
            </Link>
          </div>
          {projects.length === 0 ? (
            <EmptyState title="No projects yet" description="Create your first project to organize tasks." />
          ) : (
            <div className="space-y-2.5">
              {projects.slice(0, 6).map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div>
                    <p className="text-sm font-semibold">{p.name}</p>
                    <p className="text-xs text-slate-400">
                      {p.projectKey} • {p.completedTasks}/{p.totalTasks} tasks done
                    </p>
                  </div>
                  <Badge className={PROJECT_STATUS_META[p.status].badgeClass}>
                    {PROJECT_STATUS_META[p.status].label}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Workspace Activity Feed</h2>
          {activity.length === 0 ? (
            <EmptyState title="No recent activity" description="Activity logs appear as the team collaborates." />
          ) : (
            <div className="space-y-3">
              {activity.map((item) => (
                <div key={item.id} className="flex items-start gap-3 text-xs">
                  <Avatar name={item.actorName} src={item.actorAvatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-semibold">{item.actorName}</span>{' '}
                      <span className="text-slate-500 dark:text-slate-400">{item.details || item.action}</span>
                    </p>
                    <p className="text-[11px] text-slate-400">{formatRelativeTime(item.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
