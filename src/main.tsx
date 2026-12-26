import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { JianziProvider } from './context/JianziContext';
import { ToastProvider } from './context/ToastContext';
import { installDoubleTapGuard } from './lib/doubleTapGuard';
import './styles/index.css';

installDoubleTapGuard();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <JianziProvider>
        <App />
      </JianziProvider>
    </ToastProvider>
  </StrictMode>,
);

if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    registerSW({ immediate: true });
  });
}
