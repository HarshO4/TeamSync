import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Trash2, UserPlus } from 'lucide-react';
import { workspacesApi } from '@/api/workspaces';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { useRealtimeStore } from '@/store/realtimeStore';
import { toast } from '@/store/toastStore';
import type { WorkspaceRole } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { formatDate } from '@/utils/format';

export function MembersPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('MEMBER');
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);

  const { data: workspace } = useQuery({
    queryKey: ['workspace', activeWorkspaceId],
    queryFn: () => workspacesApi.get(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['workspace-members', activeWorkspaceId],
    queryFn: () => workspacesApi.members(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const canManageInvites =
    workspace?.currentUserRole === 'WORKSPACE_ADMIN' ||
    workspace?.currentUserRole === 'PROJECT_MANAGER';
  const isAdmin = workspace?.currentUserRole === 'WORKSPACE_ADMIN';

  const { data: invitations = [] } = useQuery({
    queryKey: ['workspace-invitations', activeWorkspaceId],
    queryFn: () => workspacesApi.invitations(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId && canManageInvites),
  });

  const inviteMut = useMutation({
    mutationFn: () =>
      workspacesApi.createInvitation(activeWorkspaceId!, {
        email: inviteEmail.trim() || undefined,
        role: inviteRole,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['workspace-invitations', activeWorkspaceId] });
      setInviteOpen(false);
      setInviteEmail('');
      toast.success('Invitation created', `Share code: ${created.inviteCode}`);
    },
    onError: (err) => toast.error('Could not create invitation', getApiErrorMessage(err)),
  });

  const roleMut = useMutation({
    mutationFn: ({ targetUserId, role }: { targetUserId: string; role: WorkspaceRole }) =>
      workspacesApi.updateMemberRole(activeWorkspaceId!, targetUserId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace-members', activeWorkspaceId] });
      toast.success('Role updated');
    },
    onError: (err) => toast.error('Role update failed', getApiErrorMessage(err)),
  });

  const removeMut = useMutation({
    mutationFn: (targetUserId: string) => workspacesApi.removeMember(activeWorkspaceId!, targetUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace-members', activeWorkspaceId] });
      setRemovingUserId(null);
      toast.info('Member removed');
    },
    onError: (err) => toast.error('Could not remove member', getApiErrorMessage(err)),
  });

  const revokeMut = useMutation({
    mutationFn: (invId: string) => workspacesApi.revokeInvitation(activeWorkspaceId!, invId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace-invitations', activeWorkspaceId] });
      toast.info('Invitation revoked');
    },
  });

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    toast.success('Copied invite code', code);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workspace Members</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage team access, roles, and workspace invitation codes
          </p>
        </div>
        {canManageInvites && (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" /> Invite Member
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <Skeleton className="h-48" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900/70">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Presence</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((m) => {
                  const presence = presenceByUserId[m.userId] || m.presence;
                  const isOwner = workspace?.ownerId === m.userId;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={m.fullName} src={m.avatarUrl} size="sm" presence={presence} />
                          <div>
                            <p className="font-medium">
                              {m.fullName} {m.userId === user?.id && <span className="text-xs text-slate-400">(You)</span>}
                            </p>
                            <p className="text-xs text-slate-400">{m.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {presence}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {isAdmin && !isOwner ? (
                          <select
                            aria-label={`Role for ${m.fullName}`}
                            value={m.role}
                            onChange={(e) =>
                              roleMut.mutate({ targetUserId: m.userId, role: e.target.value as WorkspaceRole })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                          >
                            <option value="WORKSPACE_ADMIN">WORKSPACE_ADMIN</option>
                            <option value="PROJECT_MANAGER">PROJECT_MANAGER</option>
                            <option value="MEMBER">MEMBER</option>
                          </select>
                        ) : (
                          <Badge className="bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                            {m.role} {isOwner ? '• Owner' : ''}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDate(m.joinedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {isAdmin && !isOwner && (
                          <button
                            type="button"
                            onClick={() => setRemovingUserId(m.userId)}
                            className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                            title="Remove member"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {canManageInvites && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Pending Invitations ({invitations.length})</h2>
          {invitations.length === 0 ? (
            <EmptyState
              title="No pending invitations"
              description="Generate an invite code to onboard new team members."
            />
          ) : (
            <div className="space-y-2">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold">
                      Code: <span className="font-mono text-brand-600 dark:text-brand-400">{inv.inviteCode}</span>
                    </p>
                    <p className="text-slate-400">
                      {inv.email ? `Restricted to ${inv.email}` : 'Open invite code'} • Role: {inv.role} • Expires{' '}
                      {formatDate(inv.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => copyCode(inv.inviteCode)}>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => revokeMut.mutate(inv.id)}>
                      Revoke
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
        description="Generates an invitation code. Leave email blank for a shareable team invite code."
      >
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            inviteMut.mutate();
          }}
        >
          <Input
            label="Email (Optional)"
            type="email"
            placeholder="teammate@company.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
          />
          <Select label="Role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}>
            <option value="MEMBER">Member</option>
            <option value="PROJECT_MANAGER">Project Manager</option>
            <option value="WORKSPACE_ADMIN">Workspace Admin</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={inviteMut.isPending}>
              Generate Invite
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removingUserId)}
        onClose={() => setRemovingUserId(null)}
        onConfirm={() => removingUserId && removeMut.mutate(removingUserId)}
        title="Remove Workspace Member"
        message="Are you sure you want to remove this member from the workspace?"
        confirmLabel="Remove Member"
        loading={removeMut.isPending}
      />
    </div>
  );
}
