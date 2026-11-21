import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('BI Book ErrorBoundary caught error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
            <p className="text-xs font-semibold text-amber-700">BI Book · BI Books Publisher</p>
            <h1 className="mt-2 font-serif text-2xl font-semibold text-slate-900">
              Something went wrong
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              We ran into an unexpected application or database permission error. Reload the page
              to continue browsing BI Book.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 h-11 rounded-md bg-[#0F172A] px-5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Reload BI Book
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
