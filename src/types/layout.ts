// ============================================================
// TRAME v2 — Types pour le systeme de layout multi-panneaux
// ============================================================

export type PanelContent =
  | 'editor'     // Editeur de bloc
  | 'graph'      // Graphe de connaissances
  | 'canvas'     // Canvas DSRP
  | 'table'      // Vue table/base de donnees
  | 'empty'      // Panneau vide avec selecteur

export type SplitDirection = 'horizontal' | 'vertical'

export type LayoutNode =
  | { kind: 'leaf'; id: string; content: PanelContent; blockId?: string }
  | {
      kind: 'split'
      id: string
      direction: SplitDirection
      ratio: number            // 0.0 - 1.0
      first: LayoutNode
      second: LayoutNode
    }

export interface Workspace {
  id: string
  name: string
  icon: string
  description: string
  layout: LayoutNode
  sidebarWidth: number
  sidebarOpen: boolean
  createdAt: string
  updatedAt: string
}

// === Workspaces par defaut ===

export const DEFAULT_WORKSPACES: Workspace[] = [
  {
    id: 'ws-deep',
    name: 'Deep Work',
    icon: '🎯',
    description: 'Concentration sur un seul bloc',
    layout: { kind: 'leaf', id: 'p1', content: 'editor' },
    sidebarWidth: 260,
    sidebarOpen: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ws-explore',
    name: 'Exploration',
    icon: '🔍',
    description: 'Editeur + Graphe cote a cote',
    layout: {
      kind: 'split',
      id: 's1',
      direction: 'horizontal',
      ratio: 0.5,
      first: { kind: 'leaf', id: 'p1', content: 'editor' },
      second: { kind: 'leaf', id: 'p2', content: 'graph' },
    },
    sidebarWidth: 260,
    sidebarOpen: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ws-canvas',
    name: 'Canvas DSRP',
    icon: '🗺️',
    description: 'Pensee visuelle DSRP',
    layout: {
      kind: 'split',
      id: 's1',
      direction: 'horizontal',
      ratio: 0.45,
      first: { kind: 'leaf', id: 'p1', content: 'editor' },
      second: { kind: 'leaf', id: 'p2', content: 'canvas' },
    },
    sidebarWidth: 260,
    sidebarOpen: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]

// === Labels et icones pour les types de panneaux ===

export const PANEL_META: Record<PanelContent, { label: string; icon: string; color: string }> = {
  editor: { label: 'Editeur', icon: '📝', color: '#3b82f6' },
  graph: { label: 'Graphe', icon: '🕸️', color: '#10b981' },
  canvas: { label: 'Canvas', icon: '🗺️', color: '#8b5cf6' },
  table: { label: 'Table', icon: '🗃️', color: '#ec4899' },
  empty: { label: 'Vide', icon: '➕', color: '#6b7280' },
}
