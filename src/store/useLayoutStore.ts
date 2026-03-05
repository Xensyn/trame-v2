// ============================================================
// TRAME v2 — Layout store (panneaux, workspaces)
// Arbre binaire recursif pour les splits de panneaux.
// Port adapte de trame-studio/src/store/useLayoutStore.ts
// ============================================================

import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { v4 as uuidv4 } from 'uuid'
import type { LayoutNode, Workspace, PanelContent, SplitDirection } from '@/types/layout'
import { DEFAULT_WORKSPACES } from '@/types/layout'
import { saveLayout, loadLayout, createDebouncedSaver } from '@/lib/storage'

// === State & Actions ===

interface LayoutState {
  workspaces: Workspace[]
  activeWorkspaceId: string
}

interface LayoutActions {
  // Workspace
  getActiveWorkspace(): Workspace
  setActiveWorkspace(id: string): void
  createWorkspace(data: Partial<Workspace> & { name: string }): string
  updateWorkspaceMeta(id: string, meta: Partial<Pick<Workspace, 'name' | 'icon' | 'description'>>): void
  deleteWorkspace(id: string): void
  resetWorkspace(id: string): void

  // Panel
  setPanelContent(panelId: string, content: PanelContent, blockId?: string): void
  splitPanel(panelId: string, direction: SplitDirection, newContent: PanelContent): void
  closePanel(panelId: string): void
  updateRatio(splitId: string, ratio: number): void

  // Persistence
  save(): void
  load(): Promise<void>
}

type LayoutStore = LayoutState & LayoutActions

// === Utilitaires d'arbre ===

function findNode(root: LayoutNode, id: string): LayoutNode | null {
  if (root.id === id) return root
  if (root.kind === 'split') {
    return findNode(root.first, id) ?? findNode(root.second, id)
  }
  return null
}

function replaceNode(root: LayoutNode, id: string, replacement: LayoutNode): LayoutNode {
  if (root.id === id) return replacement
  if (root.kind === 'split') {
    return {
      ...root,
      first: replaceNode(root.first, id, replacement),
      second: replaceNode(root.second, id, replacement),
    }
  }
  return root
}

function removeLeaf(root: LayoutNode, leafId: string): LayoutNode | null {
  if (root.kind === 'leaf') {
    return root.id === leafId ? null : root
  }

  // C'est un split
  if (root.first.id === leafId) return root.second
  if (root.second.id === leafId) return root.first

  // Chercher plus profond
  if (root.first.kind === 'split') {
    const result = removeLeaf(root.first, leafId)
    if (result !== root.first) {
      return result ? { ...root, first: result } : root.second
    }
  }
  if (root.second.kind === 'split') {
    const result = removeLeaf(root.second, leafId)
    if (result !== root.second) {
      return result ? { ...root, second: result } : root.first
    }
  }

  return root
}

function updateRatioInTree(root: LayoutNode, splitId: string, ratio: number): LayoutNode {
  if (root.kind === 'split') {
    if (root.id === splitId) {
      return { ...root, ratio: Math.max(0.15, Math.min(0.85, ratio)) }
    }
    return {
      ...root,
      first: updateRatioInTree(root.first, splitId, ratio),
      second: updateRatioInTree(root.second, splitId, ratio),
    }
  }
  return root
}

function getFirstLeaf(node: LayoutNode): LayoutNode {
  if (node.kind === 'leaf') return node
  return getFirstLeaf(node.first)
}

// === Saver debouncee ===

const debouncedSave = createDebouncedSaver<{ workspaces: Workspace[]; activeWorkspaceId: string }>(
  (data) => saveLayout(data)
)

// === Le Store ===

export const useLayoutStore = create<LayoutStore>()(
  subscribeWithSelector((set, get) => ({
    workspaces: [...DEFAULT_WORKSPACES],
    activeWorkspaceId: DEFAULT_WORKSPACES[0].id,

    // === Workspace ===

    getActiveWorkspace() {
      const state = get()
      return state.workspaces.find(w => w.id === state.activeWorkspaceId) ?? state.workspaces[0]
    },

    setActiveWorkspace(id) {
      set({ activeWorkspaceId: id })
      const state = get()
      debouncedSave({ workspaces: state.workspaces, activeWorkspaceId: id })
    },

    createWorkspace(data) {
      const id = uuidv4()
      const now = new Date().toISOString()
      const ws: Workspace = {
        id,
        name: data.name,
        icon: data.icon ?? '📋',
        description: data.description ?? '',
        layout: data.layout ?? { kind: 'leaf', id: 'p1', content: 'editor' },
        sidebarWidth: data.sidebarWidth ?? 260,
        sidebarOpen: data.sidebarOpen ?? true,
        createdAt: now,
        updatedAt: now,
      }

      set(state => {
        const workspaces = [...state.workspaces, ws]
        debouncedSave({ workspaces, activeWorkspaceId: state.activeWorkspaceId })
        return { workspaces }
      })

      return id
    },

    updateWorkspaceMeta(id, meta) {
      set(state => {
        const workspaces = state.workspaces.map(ws =>
          ws.id === id
            ? { ...ws, ...meta, updatedAt: new Date().toISOString() }
            : ws
        )
        debouncedSave({ workspaces, activeWorkspaceId: state.activeWorkspaceId })
        return { workspaces }
      })
    },

    deleteWorkspace(id) {
      set(state => {
        // Ne pas supprimer le dernier workspace
        if (state.workspaces.length <= 1) return state

        const workspaces = state.workspaces.filter(ws => ws.id !== id)
        const activeWorkspaceId = state.activeWorkspaceId === id
          ? workspaces[0].id
          : state.activeWorkspaceId

        debouncedSave({ workspaces, activeWorkspaceId })
        return { workspaces, activeWorkspaceId }
      })
    },

    resetWorkspace(id) {
      const defaultWs = DEFAULT_WORKSPACES.find(w => w.id === id)
      if (!defaultWs) return

      set(state => {
        const workspaces = state.workspaces.map(ws =>
          ws.id === id ? { ...defaultWs, updatedAt: new Date().toISOString() } : ws
        )
        debouncedSave({ workspaces, activeWorkspaceId: state.activeWorkspaceId })
        return { workspaces }
      })
    },

    // === Panel ===

    setPanelContent(panelId, content, blockId) {
      set(state => {
        const ws = state.workspaces.find(w => w.id === state.activeWorkspaceId)
        if (!ws) return state

        const newLayout = replaceNode(ws.layout, panelId, {
          kind: 'leaf',
          id: panelId,
          content,
          blockId,
        })

        const workspaces = state.workspaces.map(w =>
          w.id === ws.id ? { ...w, layout: newLayout, updatedAt: new Date().toISOString() } : w
        )
        debouncedSave({ workspaces, activeWorkspaceId: state.activeWorkspaceId })
        return { workspaces }
      })
    },

    splitPanel(panelId, direction, newContent) {
      set(state => {
        const ws = state.workspaces.find(w => w.id === state.activeWorkspaceId)
        if (!ws) return state

        const existingPanel = findNode(ws.layout, panelId)
        if (!existingPanel) return state

        const splitNode: LayoutNode = {
          kind: 'split',
          id: uuidv4(),
          direction,
          ratio: 0.5,
          first: existingPanel,
          second: { kind: 'leaf', id: uuidv4(), content: newContent },
        }

        const newLayout = replaceNode(ws.layout, panelId, splitNode)

        const workspaces = state.workspaces.map(w =>
          w.id === ws.id ? { ...w, layout: newLayout, updatedAt: new Date().toISOString() } : w
        )
        debouncedSave({ workspaces, activeWorkspaceId: state.activeWorkspaceId })
        return { workspaces }
      })
    },

    closePanel(panelId) {
      set(state => {
        const ws = state.workspaces.find(w => w.id === state.activeWorkspaceId)
        if (!ws) return state

        const newLayout = removeLeaf(ws.layout, panelId)
        if (!newLayout) return state // Ne pas supprimer le dernier panneau

        const workspaces = state.workspaces.map(w =>
          w.id === ws.id ? { ...w, layout: newLayout, updatedAt: new Date().toISOString() } : w
        )
        debouncedSave({ workspaces, activeWorkspaceId: state.activeWorkspaceId })
        return { workspaces }
      })
    },

    updateRatio(splitId, ratio) {
      set(state => {
        const ws = state.workspaces.find(w => w.id === state.activeWorkspaceId)
        if (!ws) return state

        const newLayout = updateRatioInTree(ws.layout, splitId, ratio)

        const workspaces = state.workspaces.map(w =>
          w.id === ws.id ? { ...w, layout: newLayout } : w
        )
        // Pas de save ici (on save au mouseUp)
        return { workspaces }
      })
    },

    // === Persistence ===

    save() {
      const { workspaces, activeWorkspaceId } = get()
      debouncedSave({ workspaces, activeWorkspaceId })
    },

    async load() {
      const data = await loadLayout()
      if (data) {
        set({
          workspaces: data.workspaces,
          activeWorkspaceId: data.activeWorkspaceId,
        })
      }
    },
  }))
)

// Export utilitaire
export { getFirstLeaf }
