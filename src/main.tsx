import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import './index.css';

// Register auto-updating PWA service worker in web browsers (skip inside Tauri native WebView)
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  !window.__TAURI__ &&
  !window.__TAURI_INTERNALS__
) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
