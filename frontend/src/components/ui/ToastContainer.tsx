import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '@/store/toastStore';
import { cn } from '@/utils/format';

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2">
      {toasts.map((item) => (
        <div
          key={item.id}
          className={cn(
            'flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg dark:bg-slate-900',
            item.variant === 'error' && 'border-rose-200 dark:border-rose-900',
            item.variant === 'success' && 'border-emerald-200 dark:border-emerald-900',
            item.variant === 'info' && 'border-slate-200 dark:border-slate-800'
          )}
        >
          {item.variant === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />}
          {item.variant === 'error' && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />}
          {item.variant === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</p>
            {item.description && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => removeToast(item.id)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
