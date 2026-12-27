import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

const ToastContext = createContext(null);
let nextToastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const showToast = useCallback((message, type = 'success') => {
    const id = ++nextToastId;
    setToasts((current) => [...current, { id, message, type }].slice(-4));
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    const onToast = (event) => {
      const { message, type } = event.detail || {};
      if (message) showToast(message, type);
    };
    window.addEventListener('vibeclub:toast', onToast);
    return () => window.removeEventListener('vibeclub:toast', onToast);
  }, [showToast]);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-toast flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 max-md:bottom-auto max-md:left-1/2 max-md:right-auto max-md:top-3 max-md:-translate-x-1/2">
        {toasts.map((toast) => (
          <div key={toast.id} role="status" className={`ui-slide-up pointer-events-auto flex items-center gap-2 rounded-2xl border bg-elevated px-4 py-3 text-sm font-medium text-ink shadow-popover ${toast.type === 'error' ? 'border-danger/40' : 'border-line'}`}>
            {toast.type === 'error' ? <AlertCircle size={18} className="shrink-0 text-danger" /> : <CheckCircle2 size={18} className="shrink-0 text-accent" />}
            <span className="min-w-0 flex-1 break-words">{toast.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
              className="rounded-full p-1 text-subtle hover:bg-canvas hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const showToast = useContext(ToastContext);
  if (!showToast) throw new Error('useToast must be used inside ToastProvider');
  return showToast;
}
