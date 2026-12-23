import React from 'react';
import { PROGRESS_STORAGE_KEY } from '../lib/progress';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    // Keep failure diagnosable without crashing the whole document
    console.error('BSDM UI error:', error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted frames
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{
          backgroundColor: 'var(--bg-canvas, #f7f6f2)',
          color: 'var(--text-primary, #16181d)',
        }}
      >
        <div
          className="max-w-md w-full rounded-xl border p-6 text-center space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface, #ffffff)',
            borderColor: 'var(--border-subtle, #e2dfd7)',
          }}
        >
          <h1 className="font-display text-xl font-semibold">
            Something went wrong
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary, #434955)' }}>
            An unexpected display error occurred. Reloading usually fixes it; if it repeats, reset your locally saved reading preferences.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 text-xs font-semibold rounded-md btn-accent cursor-pointer"
            >
              Reload page
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="px-4 py-2 text-xs font-medium rounded-md border btn-ghost cursor-pointer"
            >
              Reset preferences &amp; reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
