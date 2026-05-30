// src/components/layout/ErrorBoundary.jsx
// React error boundaries MUST be class components — there is no hook equivalent (Section 4.9).
//
// Usage: wrap each tab individually so one broken tab cannot crash the whole app:
//   <ErrorBoundary key="overview"><OverviewTab /></ErrorBoundary>
//   <ErrorBoundary key="log"><LogTab /></ErrorBoundary>
//   <ErrorBoundary key="settings"><SettingsTab /></ErrorBoundary>
//
// The key prop forces a fresh boundary instance per tab, so a recovered error in one
// tab does not affect the others.
import React from 'react';

class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="p-6 bg-[#1C2B3A] border border-[#EF4444] rounded-xl m-4">
        <p className="text-[#EF4444] font-semibold mb-2">Something went wrong in this section</p>
        <p className="text-[#8A9BB0] text-sm font-mono mb-4">{this.state.error?.message}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-[#2A3F52] text-white rounded-lg text-sm"
        >
          Reload
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
