import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Traker ErrorBoundary caught:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFFFF] text-[#000000] dark:bg-[#0A0A0A] dark:text-[#F5F5F5] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-6">
            <h1 className="text-base font-semibold">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#666666] dark:text-[#999999]">
              Your local tasks remain saved in your browser. Reload to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[44px] rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] px-4 py-2 text-sm font-medium hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              Reload Traker
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
