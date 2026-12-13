import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected application error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 matchdesk-backdrop text-slate-900 dark:text-slate-100">
          <div className="max-w-md w-full ios-widget bg-white/75 dark:bg-white/[0.06] p-7 border border-slate-900/10 dark:border-white/[0.14] shadow-xl space-y-4">
            <h2 className="text-xl font-bold tracking-tight">Something interrupted the session</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300/80 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ios-bubble-btn px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-sm font-semibold shadow-lg shadow-[#5B3DF5]/30 cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
