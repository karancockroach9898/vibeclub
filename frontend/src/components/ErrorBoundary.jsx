import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('VibeClub UI error:', error, info?.componentStack);
  }

  reset = () => {
    this.setState({ error: null });
    if (typeof window !== 'undefined') window.location.assign('/');
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-canvas px-4 py-10 text-ink">
        <div role="alert" className="w-full max-w-md rounded-2xl border border-line bg-surface p-7 text-center shadow-card">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <AlertTriangle size={22} />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight">Something went wrong</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            This view hit an unexpected error. Your session and data are safe — try reloading the page.
          </p>
          <p className="mt-3 break-words rounded-lg bg-canvas px-3 py-2 font-mono text-[11px] text-muted">
            {this.state.error?.message || 'Unknown error'}
          </p>
          <button
            type="button"
            onClick={this.reset}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
          >
            <RefreshCw size={16} /> Reload VibeClub
          </button>
        </div>
      </div>
    );
  }
}
