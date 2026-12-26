import React from 'react';

export default class MapErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected WebGL rendering interruption.',
    };
  }

  componentDidCatch(error, info) {
    // Preserve console visibility for developer diagnostics without crashing host route
    console.error('Paradis Orbital Recon ErrorBoundary:', error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onRetry) this.props.onRetry();
  };

  handleLiteFallback = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onSwitchLite) this.props.onSwitchLite();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="paradis-recovery-overlay interactive">
          <div className="paradis-recovery-card tactical-glass">
            <p className="text-[10px] tracking-[0.35em] text-red-400 mb-2">&gt; TELEMETRY FAULT DETECTED</p>
            <h2 className="text-xl font-bold tracking-wider text-white mb-2">ORBITAL FEED INTERRUPTED</h2>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">{this.state.errorMessage}</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={this.handleLiteFallback}
                className="border border-sky-400 text-sky-300 px-3 py-1.5 text-xs tracking-widest hover:bg-sky-400 hover:text-black transition cursor-pointer"
              >
                [ SWITCH TO LITE MODE ]
              </button>
              <button
                type="button"
                onClick={this.handleRetry}
                className="border border-red-500 text-red-400 px-3 py-1.5 text-xs tracking-widest hover:bg-red-500 hover:text-black transition cursor-pointer"
              >
                [ RETRY TELEMETRY ]
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
