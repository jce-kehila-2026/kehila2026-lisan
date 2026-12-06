import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { installSessionGuard } from './services/session.js';
import './i18n/index.js';
import './styles/global.css';

// Disable browser scroll restoration so every page load/refresh starts at y=0.
// Must run before React mounts so there is no visible jump after first paint.
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
window.scrollTo(0, 0);

installSessionGuard();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
