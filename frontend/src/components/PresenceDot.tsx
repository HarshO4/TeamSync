import { cn } from '@/utils/format';
import type { PresenceStatus } from '@/types';

const STATUS_COLORS: Record<PresenceStatus, string> = {
  ONLINE: 'bg-emerald-500',
  AWAY: 'bg-amber-400',
  OFFLINE: 'bg-slate-400 dark:bg-slate-600',
};

export function PresenceDot({
  status = 'OFFLINE',
  className,
}: {
  status?: PresenceStatus;
  className?: string;
}) {
  return (
    <span
      title={status}
      className={cn('inline-block h-2.5 w-2.5 rounded-full', STATUS_COLORS[status], className)}
    />
  );
}
