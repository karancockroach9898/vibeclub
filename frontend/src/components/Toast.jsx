import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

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
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 max-md:bottom-auto max-md:left-1/2 max-md:right-auto max-md:top-3 max-md:-translate-x-1/2">
        {toasts.map((toast) => (
          <div key={toast.id} role="status" className={`pointer-events-auto flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink shadow-xl ${toast.type === 'error' ? 'border-red-500/50' : ''}`}>
            {toast.type === 'error' ? <AlertCircle size={18} className="shrink-0 text-red-500" /> : <CheckCircle2 size={18} className="shrink-0 text-accent" />}
            <span>{toast.message}</span>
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
