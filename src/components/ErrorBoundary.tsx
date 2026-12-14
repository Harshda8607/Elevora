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
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen aurora-backdrop flex items-center justify-center p-6">
          <div className="surface-card rounded-2xl max-w-lg w-full p-8 space-y-4">
            <h2 className="text-xl font-semibold text-[#F8FAFC]">
              Something interrupted your session
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              {this.state.message.startsWith('{')
                ? 'A database permission or connectivity check failed. Please refresh and verify your signed-in account.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] text-sm font-medium text-[#F8FAFC] transition-colors"
            >
              Reload ELEVORA
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
