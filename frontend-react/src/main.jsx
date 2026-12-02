import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { LocationProvider } from './context/LocationContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import './index.css';

// A hard refresh should start at the top of the page. The browser's default
// scroll restoration can restore an old offset before the home page's images
// and sections have finished laying out, which makes the viewport drift.
const navigationEntry = performance.getEntriesByType?.('navigation')?.[0];
if (navigationEntry?.type === 'reload') {
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }
  window.addEventListener('pageshow', () => window.scrollTo(0, 0), { once: true });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <LocationProvider>
          <SocketProvider>
            <App />
          </SocketProvider>
        </LocationProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
