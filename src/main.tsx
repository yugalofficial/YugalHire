import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && window.location.search.startsWith('?/')) {
  const decoded = window.location.search
    .slice(1)
    .split('&')
    .map((s) => s.replace(/~and~/g, '&'))
    .join('?');
  const basePath = window.location.pathname.replace(/\/+$/, '');
  window.history.replaceState(null, '', `${basePath}${decoded}${window.location.hash}`);
}

createRoot(document.getElementById('root')!).render(<App />);
