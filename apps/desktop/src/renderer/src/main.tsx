import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
// M19a: bundled UI and code fonts (SIL OFL; the CSP is default-src 'self'
// and the app works offline), then the tokens and the control styles.
import '@fontsource-variable/inter';
import '@fontsource-variable/fira-code';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './monacoEnvironment';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TooltipLayer } from './components/ui/misc';

// M19a: `?gallery` shows every control in every state and theme instead of
// the app (for reviewing the control set; nothing links to it).
const Gallery = lazy(() => import('./components/ui/Gallery'));
const showGallery = new URLSearchParams(window.location.search).has('gallery');

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <div style={{ height: '100%' }}>
      <ErrorBoundary label="ScadStudio" onReload={() => window.location.reload()}>
        {showGallery ? (
          <Suspense fallback={null}>
            <Gallery />
          </Suspense>
        ) : (
          <App />
        )}
      </ErrorBoundary>
      <TooltipLayer />
    </div>
  </StrictMode>,
);
