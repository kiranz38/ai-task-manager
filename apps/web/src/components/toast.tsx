'use client';

import { useForgeStore } from '@/store';

const TYPE_STYLES = {
  success: 'bg-forge-success/5 border-forge-success/20 text-forge-success',
  error: 'bg-forge-error/5 border-forge-error/20 text-forge-error',
  warning: 'bg-forge-warning/5 border-forge-warning/20 text-forge-warning',
  info: 'bg-forge-primary/5 border-forge-primary/20 text-forge-primary',
};

export function ToastContainer() {
  const { toasts, removeToast } = useForgeStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`border rounded-md px-4 py-3 text-sm shadow-md max-w-sm bg-white ${TYPE_STYLES[toast.type]}`}
        >
          <div className="flex items-center justify-between gap-3">
            <span>{toast.message}</span>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-current opacity-60 hover:opacity-100 shrink-0"
            >
              x
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
