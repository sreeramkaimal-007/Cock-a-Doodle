import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Safe CanvasRenderingContext2D.roundRect polyfill for older browsers/WebViews
if (
  typeof CanvasRenderingContext2D !== 'undefined' &&
  typeof CanvasRenderingContext2D.prototype.roundRect !== 'function'
) {
  CanvasRenderingContext2D.prototype.roundRect = function (
    x: number,
    y: number,
    w: number,
    h: number,
    radii?: number | DOMPointInit | (number | DOMPointInit)[]
  ) {
    const rawR = Array.isArray(radii)
      ? (typeof radii[0] === 'number' ? radii[0] : (radii[0]?.x ?? 0))
      : (typeof radii === 'number' ? radii : (radii?.x ?? 0));
    const r = Math.max(0, Math.min(rawR, Math.abs(w) / 2, Math.abs(h) / 2));
    const x2 = x + w;
    const y2 = y + h;
    this.moveTo(x + r, y);
    this.arcTo(x2, y, x2, y2, r);
    this.arcTo(x2, y2, x, y2, r);
    this.arcTo(x, y2, x, y, r);
    this.arcTo(x, y, x2, y, r);
    this.closePath();
  };
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
