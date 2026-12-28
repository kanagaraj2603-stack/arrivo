import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { wakeServer } from './lib/api.js';

// Wake the free backend immediately, before login, so cold-start
// overlaps with the user typing instead of blocking the first screen.
wakeServer();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// PWA: register the offline-shell service worker (installable on Android).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
