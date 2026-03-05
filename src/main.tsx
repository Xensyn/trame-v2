// ============================================================
// TRAME v2 — Point d'entree
// Initialise IndexedDB avant le premier rendu React
// ============================================================

import React from 'react'
import ReactDOM from 'react-dom/client'
import { initDB } from '@/lib/storage'
import App from '@/App'
import '@/styles/global.css'

async function boot() {
  // 1. Initialiser IndexedDB
  await initDB()

  // 2. Rendre l'application
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  )
}

boot().catch(err => {
  console.error('[TRAME] Erreur au demarrage:', err)
  // Afficher un fallback si IDB echoue
  const root = document.getElementById('root')
  if (root) {
    root.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;height:100vh;background:#0f0f12;color:#e8e8f0;font-family:system-ui;flex-direction:column;gap:12px">
        <h1 style="font-size:1.5em">TRAME v2</h1>
        <p style="color:#9898b8">Erreur d'initialisation. Verifiez la console.</p>
      </div>
    `
  }
})
