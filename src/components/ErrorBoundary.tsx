import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMessage = error instanceof Error ? error.message : String(error || 'Unexpected error');
    let friendlyMessage = rawMessage;
    try {
      const parsed = JSON.parse(rawMessage);
      if (parsed && typeof parsed === 'object' && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          friendlyMessage = 'Cloud save permission error. Please sign in with a verified account or reload.';
        } else {
          friendlyMessage = parsed.error;
        }
      }
    } catch {
      // Non-JSON error message; display trimmed message
    }
    return {
      hasError: true,
      errorMessage: friendlyMessage.slice(0, 260),
    };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught an error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-slate-950 text-amber-100 flex items-center justify-center p-4 font-pixel">
          <div className="px-panel max-w-md w-full p-6 text-center space-y-4 border-4 border-amber-400">
            <h1 className="text-lg font-bold text-yellow-300 tracking-wide">
              OOPS! SOMETHING RUFFLED OUR FEATHERS
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {this.state.errorMessage || 'An unexpected error occurred while running the game.'}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="px-4 py-2 text-xs font-bold cursor-pointer"
              >
                TRY AGAIN
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 text-xs font-bold cursor-pointer"
              >
                RELOAD GAME
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
