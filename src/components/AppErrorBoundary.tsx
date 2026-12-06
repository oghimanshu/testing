import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error captured by recovery UI to prevent blank screen on web or Android WebView
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      localStorage.removeItem('econ_portal_active_course');
      localStorage.removeItem('econ_portal_theme');
      sessionStorage.clear();
    } catch {}
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EEF2F7] px-4 py-10 text-slate-900 dark:bg-[#070B14] dark:text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold tracking-wide text-[#1D4ED8] dark:text-[#60A5FA]">
            Economics Archive Recovery
          </p>
          <h1 className="mt-2 font-editorial text-2xl font-semibold text-slate-950 dark:text-slate-50">
            Something interrupted the workspace
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Reload to restore your study portal. Your offline chapters and notes stay
            safely stored on this device.
          </p>
          {this.state.errorMessage && (
            <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {this.state.errorMessage}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              Reload Portal
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              Reset View Settings
            </button>
          </div>
        </div>
      </div>
    );
  }
}
