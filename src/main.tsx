import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { GarageProvider } from './store';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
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
