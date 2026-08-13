import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  isChunkLoadError: boolean;
  error?: Error;
}

export class GlobalErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    isChunkLoadError: false,
    error: undefined
  };

  public static getDerivedStateFromError(error: Error): State {
    // Check if the error is a Vite/Webpack chunk load error
    const isChunkLoadError = 
      error?.name === "ChunkLoadError" || 
      error?.message?.includes("Failed to fetch dynamically imported module") ||
      error?.message?.includes("Importing a module script failed");
      
    return { hasError: true, isChunkLoadError, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    
    // Automatically force a hard reload if it's a chunk load error
    if (this.state.isChunkLoadError) {
      console.warn("ChunkLoadError detected. Forcing a hard reload to fetch new assets...");
      window.location.reload();
    }
  }

  public render() {
    if (this.state.hasError) {
      if (this.state.isChunkLoadError) {
        return (
          <div className="flex flex-col items-center justify-center h-full w-full bg-background p-6 text-center space-y-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <h1 className="text-xl font-bold text-text-primary">Updating application...</h1>
            <p className="text-sm text-text-secondary">Please wait while we load the latest version.</p>
          </div>
        );
      }
      
      return (
        <div className="flex flex-col items-center justify-center h-full w-full bg-background p-6 text-center space-y-4">
          <h1 className="text-xl font-bold text-danger">Something went wrong</h1>
          <p className="text-sm text-text-secondary">We encountered an unexpected error.</p>
          {this.state.error && (
            <div className="bg-surface-secondary text-left p-4 rounded-xl text-xs text-text-secondary overflow-auto max-w-full max-h-[300px] border border-border">
              <span className="font-mono text-danger font-bold mb-2 block">{this.state.error.toString()}</span>
              <pre className="font-mono">{this.state.error.stack}</pre>
            </div>
          )}
          <button 
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-surface border border-border rounded-xl text-text-primary shadow-sm active:scale-95 transition-transform"
          >
            Reload App
          </button>
        </div>
      );
    }

    return (this as any).props.children;
  }
}
