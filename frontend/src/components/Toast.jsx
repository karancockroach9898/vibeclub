import { createContext, useCallback, useContext, useEffect, useState } from 'react';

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
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 max-sm:left-1/2 max-sm:right-auto max-sm:top-3 max-sm:-translate-x-1/2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-xl border border-line bg-elevated px-4 py-3 text-sm text-ink shadow-xl ${toast.type === 'error' ? 'border-red-500/50' : ''}`}
          >
            <span className={`mr-2 inline-block h-2 w-2 rounded-full ${toast.type === 'error' ? 'bg-red-500' : 'bg-accent'}`} />
            {toast.message}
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
