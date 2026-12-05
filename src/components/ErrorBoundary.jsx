import { Component } from 'react';
import * as Sentry from '@sentry/react';

/**
 * Catches render errors so one broken screen shows a message instead of a
 * blank page. Resets when `resetKey` (e.g. the route) changes.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
    Sentry.captureException(error, { extra: { componentStack: info?.componentStack } });
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center text-white">
        <h2 className="text-xl font-bold">Algo deu errado nesta tela</h2>
        <p className="max-w-sm text-sm text-[#CEEDB2]">
          O erro foi registrado. Tente novamente ou volte para outra página.
        </p>
        <button
          type="button"
          onClick={() => this.setState({ error: null })}
          className="h-11 rounded-lg bg-[#CEF17B] px-6 font-bold text-[#080626] hover:bg-[#ddff91]"
        >
          Tentar novamente
        </button>
      </div>
    );
  }
}
