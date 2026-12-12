import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationsApi } from '@/api/notifications';
import { toast } from '@/store/toastStore';
import type { NotificationItem } from '@/types';
import { Badge, Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { cn, formatRelativeTime } from '@/utils/format';

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [onlyUnread, setOnlyUnread] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(0, 50),
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markAllMut = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
      toast.success('All notifications marked as read');
    },
  });

  const items = (data?.content || []).filter((n) => (onlyUnread ? !n.isRead : true));

  const handleOpen = (n: NotificationItem) => {
    if (!n.isRead) {
      markReadMut.mutate(n.id);
    }
    if (n.referenceType === 'TASK' && n.referenceId) {
      navigate(`/tasks/${n.referenceId}`);
    } else if (n.referenceType === 'PROJECT' && n.referenceId) {
      navigate(`/projects/${n.referenceId}`);
    } else if (n.referenceType === 'CHANNEL') {
      navigate('/chat');
    } else if (n.referenceType === 'DM') {
      navigate('/dm');
    } else if (n.referenceType === 'INVITATION') {
      navigate('/workspace');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Task assignments, mentions, invitations, and direct message alerts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={onlyUnread ? 'primary' : 'outline'}
            onClick={() => setOnlyUnread((v) => !v)}
          >
            {onlyUnread ? 'Showing Unread' : 'Unread Only'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => markAllMut.mutate()} loading={markAllMut.isPending}>
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="All caught up"
          description={onlyUnread ? 'No unread notifications right now.' : 'Notifications will appear here in real time.'}
        />
      ) : (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => handleOpen(n)}
              className={cn(
                'flex cursor-pointer items-start justify-between gap-4 p-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50',
                !n.isRead && 'bg-brand-50/40 dark:bg-brand-950/20'
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-brand-600" />}
                  <p className="text-sm font-semibold">{n.title}</p>
                  <Badge className="bg-slate-100 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {n.type}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">{formatRelativeTime(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    markReadMut.mutate(n.id);
                  }}
                >
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
