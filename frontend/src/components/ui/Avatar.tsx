import { cn, getInitials } from '@/utils/format';
import type { PresenceStatus } from '@/types';
import { PresenceDot } from '@/components/PresenceDot';

export function Avatar({
  name,
  src,
  size = 'md',
  presence,
  className,
}: {
  name?: string | null;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  presence?: PresenceStatus;
  className?: string;
}) {
  const sizeClass = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-7 w-7 text-xs',
    md: 'h-9 w-9 text-xs',
    lg: 'h-12 w-12 text-base',
  }[size];

  return (
    <div className={cn('relative inline-flex shrink-0', className)}>
      {src ? (
        <img
          src={src}
          alt={name || 'User avatar'}
          className={cn('rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700', sizeClass)}
        />
      ) : (
        <div
          className={cn(
            'flex items-center justify-center rounded-full bg-brand-600/15 font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300',
            sizeClass
          )}
        >
          {getInitials(name)}
        </div>
      )}
      {presence && (
        <PresenceDot
          status={presence}
          className="absolute -bottom-0.5 -right-0.5 ring-2 ring-white dark:ring-slate-900"
        />
      )}
    </div>
  );
}
