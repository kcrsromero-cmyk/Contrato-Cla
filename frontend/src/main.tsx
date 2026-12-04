import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Only the real deployment sets VITE_ENABLE_ANALYTICS=true — local/dev builds never load this,
// so they don't pay for a slow DNS/TLS round trip to an external domain, and local testing
// traffic never pollutes the real visitor analytics.
if (import.meta.env.VITE_ENABLE_ANALYTICS === 'true') {
  const script = document.createElement('script');
  script.defer = true;
  script.src = 'https://analytics.contrata360.click/script.js';
  script.dataset.websiteId = 'be99613a-5100-43a0-947a-a6a5e6d47827';
  document.head.appendChild(script);
}
