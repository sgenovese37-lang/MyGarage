import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { GarageProvider } from './store';
import './styles.css';
import { isNative } from './platform';
import { initNative } from './native';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GarageProvider>
      <App />
    </GarageProvider>
  </StrictMode>,
);

if (isNative()) {
  void initNative();
} else if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
}
