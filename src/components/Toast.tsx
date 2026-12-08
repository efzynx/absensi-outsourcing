import { useCallback, useEffect, useRef, useState } from 'react';
import { IconAlert, IconCheckCircle, IconX } from './Icons';

export type ToastKind = 'success' | 'error' | 'info';

export type ToastState = {
  id: number;
  kind: ToastKind;
  message: string;
};

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | null>(null);

  const notify = useCallback((message: string, kind: ToastKind = 'success') => {
    if (timer.current) window.clearTimeout(timer.current);
    setToast({ id: Date.now(), kind, message });
    timer.current = window.setTimeout(() => setToast(null), kind === 'error' ? 6000 : 4200);
  }, []);

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  return { toast, notify, dismiss: () => setToast(null) };
}

export function Toast({ toast, onDismiss }: { toast: ToastState | null; onDismiss: () => void }) {
  return (
    <div
      className="toast-region"
      role={toast?.kind === 'error' ? 'alert' : 'status'}
      aria-live={toast?.kind === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      {toast && (
        <div className={`toast toast--${toast.kind}`} key={toast.id}>
          <span className="toast__icon">
            {toast.kind === 'success' ? <IconCheckCircle size={18} /> : <IconAlert size={18} />}
          </span>
          <p className="toast__message">{toast.message}</p>
          <button type="button" className="toast__close" onClick={onDismiss} aria-label="Tutup notifikasi">
            <IconX size={16} />
          </button>
        </div>
      )}
    </div>
  );
}