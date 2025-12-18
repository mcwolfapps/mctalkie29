
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';

console.log('TALKIE-CM: Inicializando sistema...');

// Registro defensivo del Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    try {
      const swUrl = new URL('./sw.js', window.location.href);
      if (swUrl.origin === window.location.origin) {
        navigator.serviceWorker.register('./sw.js', { scope: './' })
          .then(() => console.log('TALKIE-CM: PWA Offline Ready'))
          .catch(() => console.warn('TALKIE-CM: Fallo registro SW (esperado en preview)'));
      }
    } catch (e) {}
  });
}

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
  console.log('TALKIE-CM: Renderizado React completado.');
} else {
  console.error('TALKIE-CM: No se encontró el elemento root.');
}
