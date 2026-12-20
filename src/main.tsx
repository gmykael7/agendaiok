import './utils/demoSandbox';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { AppErrorBoundary } from './components/common/AppErrorBoundary';
import { ConfirmHost } from './components/common/ConfirmDialog';
import { DemoBanner } from './components/common/DemoBanner';
import { IS_DEMO } from './utils/demoSandbox';
import { BrandLoader } from './components/common/AppLoader';
import { applyMotionPreference } from './utils/motionPref';
import { setGlassTempo } from './components/liquid-glass';

applyMotionPreference();
setGlassTempo('quick');

// Trata erro de chunk dinâmico desatualizado após novo deploy
window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <ConfirmHost />
      {IS_DEMO && <DemoBanner />}
      <React.Suspense fallback={<div className="flex min-h-[60dvh] items-center justify-center"><BrandLoader size={64} label="Carregando" /></div>}><App /></React.Suspense>
    </AppErrorBoundary>
  </React.StrictMode>
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js?v=3', { updateViaCache: 'none' }).then((registration) => {
      void registration.update();
    }).catch((error) => {
      console.debug('Service Worker não registrado:', error);
    });
  });
}
