import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
          <div className="mx-auto max-w-2xl">
            <h1 className="text-2xl font-semibold">Erreur inattendue</h1>
            <p className="mt-3 text-slate-300">
              L’application a rencontré une erreur. Rechargez la page.
            </p>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
