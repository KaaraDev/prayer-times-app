import { Component } from "react";

const RELOAD_AFTER_MS = 30 * 1000;

// Vor der Anzeige sitzt niemand, der bei einem weißen Bildschirm F5 drückt:
// Fehler melden und nach kurzer Zeit selbst neu laden.
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("Anzeige abgestürzt:", error, info.componentStack);
    this.timer = setTimeout(() => window.location.reload(), RELOAD_AFTER_MS);
  }

  componentWillUnmount() {
    clearTimeout(this.timer);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-center text-white">
        <p className="text-4xl font-medium">Anzeige wird neu gestartet …</p>
        <p className="text-xl text-slate-400">Bei einem dauerhaften Fehler bitte die Browserkonsole prüfen.</p>
      </div>
    );
  }
}
