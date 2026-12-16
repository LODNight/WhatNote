import { mount } from 'svelte';
import './styles/notebook.css';
import App from './App.svelte';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const isLocal =
    window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';

  if (isLocal) {
    // Unregister any old SW on localhost so local updates always load immediately
    navigator.serviceWorker.getRegistrations().then((regs) => {
      for (const reg of regs) {
        void reg.unregister();
      }
    });
    if ('caches' in window) {
      caches.keys().then((keys) => {
        for (const k of keys) {
          void caches.delete(k);
        }
      });
    }
  } else {
    // Enable PWA offline Service Worker on deployed HTTPS origins (e.g. Cloudflare Pages)
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('/sw.js', { scope: '/' });
    });
  }
}

mount(App, {
  target: document.getElementById('app')!
});
