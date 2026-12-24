import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const STYLES = {
  success: { icon: CheckCircle2, className: 'border-emerald-400/30 text-emerald-300', bar: 'bg-emerald-400' },
  error: { icon: AlertTriangle, className: 'border-red-400/30 text-red-300', bar: 'bg-red-400' },
  info: { icon: Info, className: 'border-gold/30 text-gold', bar: 'bg-gold' },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (message, type = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((t) => [...t.slice(-2), { id, message, type }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  const toast = useMemo(
    () => ({
      success: (m) => push(m, 'success'),
      error: (m) => push(m, 'error'),
      info: (m) => push(m, 'info'),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" role="status" aria-live="polite" aria-atomic="false">
        {toasts.map(({ id, message, type }) => {
          const { icon: Icon, className, bar } = STYLES[type] || STYLES.info;
          return (
            <div
              key={id}
              className={`pointer-events-auto flex items-start gap-3 overflow-hidden rounded-xl border bg-surface/95 px-4 py-3 shadow-card backdrop-blur-xl animate-fade-up ${className}`}
            >
              <Icon size={18} className="mt-0.5 shrink-0" />
              <p className="min-w-0 flex-1 break-words text-sm text-body/90 [overflow-wrap:anywhere]">{message}</p>
              <button onClick={() => dismiss(id)} className="shrink-0 text-muted transition hover:text-body" aria-label="Dismiss">
                <X size={15} />
              </button>
              <span className={`absolute bottom-0 left-0 h-0.5 w-full ${bar} opacity-60`} />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
};
