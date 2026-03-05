// ============================================================
// TRAME v2 — Store UI (etat transitoire, non persiste en IDB)
// Navigation, theme, selection, modales
// ============================================================

import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'

const MAX_NAV_HISTORY = 50

interface UIState {
  // Navigation
  activeBlockId: string | null
  navHistory: string[]
  navIndex: number

  // Theme
  theme: 'dark' | 'light'

  // Sidebar
  sidebarOpen: boolean
  searchQuery: string

  // Selection (graphe, canvas)
  selectedBlockIds: string[]
  selectedArrowIds: string[]

  // Modales
  commandPaletteOpen: boolean
  createMenuOpen: boolean
}

interface UIActions {
  setActiveBlock(id: string | null): void
  openBlock(id: string): void
  navigateBack(): void
  navigateForward(): void

  setTheme(theme: 'dark' | 'light'): void
  toggleTheme(): void

  setSidebarOpen(open: boolean): void
  toggleSidebar(): void
  setSearchQuery(query: string): void

  setSelectedBlockIds(ids: string[]): void
  setSelectedArrowIds(ids: string[]): void
  clearSelection(): void

  setCommandPaletteOpen(open: boolean): void
  setCreateMenuOpen(open: boolean): void
}

type UIStore = UIState & UIActions

// Lire le theme depuis localStorage (mis la par le script anti-flash)
function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem('trame-theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {}
  return 'dark'
}

export const useUIStore = create<UIStore>()(
  subscribeWithSelector((set, get) => ({
    // State initial
    activeBlockId: null,
    navHistory: [],
    navIndex: -1,
    theme: getInitialTheme(),
    sidebarOpen: true,
    searchQuery: '',
    selectedBlockIds: [],
    selectedArrowIds: [],
    commandPaletteOpen: false,
    createMenuOpen: false,

    // === Navigation ===

    setActiveBlock(id) {
      set({ activeBlockId: id })
    },

    openBlock(id) {
      set(state => {
        // Tronquer l'historique au-dela de l'index actuel
        const newHistory = state.navHistory.slice(0, state.navIndex + 1)
        newHistory.push(id)

        // Limiter la taille
        if (newHistory.length > MAX_NAV_HISTORY) {
          newHistory.shift()
        }

        return {
          activeBlockId: id,
          navHistory: newHistory,
          navIndex: newHistory.length - 1,
        }
      })
    },

    navigateBack() {
      set(state => {
        if (state.navIndex <= 0) return state
        const newIndex = state.navIndex - 1
        return {
          navIndex: newIndex,
          activeBlockId: state.navHistory[newIndex] ?? null,
        }
      })
    },

    navigateForward() {
      set(state => {
        if (state.navIndex >= state.navHistory.length - 1) return state
        const newIndex = state.navIndex + 1
        return {
          navIndex: newIndex,
          activeBlockId: state.navHistory[newIndex] ?? null,
        }
      })
    },

    // === Theme ===

    setTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme)
      localStorage.setItem('trame-theme', theme)
      set({ theme })
    },

    toggleTheme() {
      const current = get().theme
      const next = current === 'dark' ? 'light' : 'dark'
      get().setTheme(next)
    },

    // === Sidebar ===

    setSidebarOpen(open) {
      set({ sidebarOpen: open })
    },

    toggleSidebar() {
      set(state => ({ sidebarOpen: !state.sidebarOpen }))
    },

    setSearchQuery(query) {
      set({ searchQuery: query })
    },

    // === Selection ===

    setSelectedBlockIds(ids) {
      set({ selectedBlockIds: ids })
    },

    setSelectedArrowIds(ids) {
      set({ selectedArrowIds: ids })
    },

    clearSelection() {
      set({ selectedBlockIds: [], selectedArrowIds: [] })
    },

    // === Modales ===

    setCommandPaletteOpen(open) {
      set({ commandPaletteOpen: open })
    },

    setCreateMenuOpen(open) {
      set({ createMenuOpen: open })
    },
  }))
)
