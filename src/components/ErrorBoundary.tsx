import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected display error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Storefront error:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] p-6 text-center text-[#0F172A]">
          <div className="panel-3d max-w-md rounded-3xl p-7">
            <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#475569]">
              {this.state.message || 'The page could not load properly. Please try reloading.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-3d mt-5 rounded-xl px-6 py-2.5 text-sm font-bold"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
