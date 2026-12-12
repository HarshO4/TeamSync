import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { workspacesApi } from '@/api/workspaces';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Feedback';

export function WorkspaceSettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, activeWorkspaceId, setActiveWorkspaceId } = useAuthStore();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: workspace, isLoading } = useQuery({
    queryKey: ['workspace', activeWorkspaceId],
    queryFn: () => workspacesApi.get(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  useEffect(() => {
    if (workspace) {
      setName(workspace.name);
      setDescription(workspace.description || '');
    }
  }, [workspace]);

  const updateMut = useMutation({
    mutationFn: () =>
      workspacesApi.update(activeWorkspaceId!, {
        name: name.trim(),
        description: description.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId] });
      toast.success('Workspace updated');
    },
    onError: (err) => toast.error('Update failed', getApiErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: () => workspacesApi.remove(activeWorkspaceId!),
    onSuccess: () => {
      setActiveWorkspaceId(null);
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setDeleteOpen(false);
      toast.success('Workspace deleted');
      navigate('/dashboard');
    },
    onError: (err) => toast.error('Delete failed', getApiErrorMessage(err)),
  });

  if (isLoading || !workspace) {
    return <Skeleton className="h-64" />;
  }

  const isAdmin = workspace.currentUserRole === 'WORKSPACE_ADMIN';
  const isOwner = workspace.ownerId === user?.id;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Workspace Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure workspace identity and administrative controls
        </p>
      </div>

      <Card className="p-6">
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            updateMut.mutate();
          }}
        >
          <Input
            label="Workspace Name"
            required
            disabled={!isAdmin}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input label="Workspace Slug" disabled value={workspace.slug} />
          <Textarea
            label="Description"
            rows={3}
            disabled={!isAdmin}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {isAdmin && (
            <div className="flex justify-end">
              <Button type="submit" loading={updateMut.isPending}>
                Save Workspace Settings
              </Button>
            </div>
          )}
        </form>
      </Card>

      {isOwner && (
        <Card className="border-rose-200 p-6 dark:border-rose-900">
          <h2 className="text-sm font-semibold text-rose-600 dark:text-rose-400">Danger Zone</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Deleting a workspace permanently removes all projects, tasks, channels, and message history.
          </p>
          <div className="mt-4">
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              Delete Workspace
            </Button>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMut.mutate()}
        title="Delete Workspace"
        message={`Permanently delete '${workspace.name}'? All projects, tasks, and chat history will be lost.`}
        confirmLabel="Delete Forever"
        loading={deleteMut.isPending}
      />
    </div>
  );
}
