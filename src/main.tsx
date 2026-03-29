import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'   // 🔴 VERY IMPORTANT (Tailwind)

// ✅ PWA: Register Service Worker for updates
if ('serviceWorker' in navigator) {
  import('virtual:pwa-register').then(({ registerSW }) => {
    const updateSW = registerSW({
      onOfflineReady() {
        console.log('[PWA] App is ready to work offline')
      },
      onNeedRefresh() {
        console.log('[PWA] App update available')
        // Optionally show a toast or prompt for update
        if (confirm('New version available! Reload to update?')) {
          updateSW(true)
        }
      },
    })
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
