// ============================================================
// TRAME v2 — Point d'entree
// Rendu direct, pas d'initialisation async necessaire.
// Le vault sera configure via l'ecran de selection dans App.
// ============================================================

import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App'
import '@/styles/global.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
