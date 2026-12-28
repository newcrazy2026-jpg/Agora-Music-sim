import React, { useCallback, useEffect, useRef, useState } from 'react';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastState {
  message: string;
  tone: ToastTone;
}

export function useInAppToast(defaultDuration = 4000) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info', duration = defaultDuration) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setToast({ message, tone });
      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, duration);
    },
    [defaultDuration]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { toast, showToast, dismissToast };
}

export const InAppToast: React.FC<{
  toast: ToastState | null;
  onDismiss: () => void;
}> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const toneClass =
    toast.tone === 'error'
      ? 'bg-zinc-950 border-red-500/50 text-red-100'
      : toast.tone === 'warning'
        ? 'bg-zinc-950 border-amber-500/50 text-amber-100'
        : toast.tone === 'success'
          ? 'bg-zinc-950 border-emerald-500/50 text-emerald-100'
          : 'bg-zinc-950 border-white/20 text-zinc-100';

  const dotClass =
    toast.tone === 'error'
      ? 'bg-red-400'
      : toast.tone === 'warning'
        ? 'bg-amber-400'
        : toast.tone === 'success'
          ? 'bg-emerald-400'
          : 'bg-zinc-300';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[250] w-[calc(100%-24px)] max-w-[400px] pointer-events-auto"
    >
      <div
        className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-2xl ${toneClass}`}
      >
        <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
        <p className="flex-1 text-xs font-medium leading-snug">{toast.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-zinc-400 hover:text-white text-sm font-bold leading-none px-1 cursor-pointer shrink-0"
        >
          ×
        </button>
      </div>
    </div>
  );
};
