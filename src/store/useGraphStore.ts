// ============================================================
// TRAME v2 — Store principal (le graphe)
// UN SEUL store pour tous les blocs et toutes les fleches.
// Les "types" (note, tache, tag, canvas...) sont juste des
// proprietes sur des blocs generiques.
// ============================================================

import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { v4 as uuidv4 } from 'uuid'
import type { Block, Arrow, PropertyMap, QueryFilter } from '@/types/block'
import { P, getType } from '@/types/block'
import { executeQuery } from '@/lib/query'
import {
  saveGraph, loadGraph, createDebouncedSaver,
  saveBlock, deleteBlockFile, saveArrows, saveGraphToLocalStorage,
  getVaultPath,
} from '@/lib/storage'

// === Types internes ===

interface GraphState {
  blocks: Record<string, Block>
  arrows: Record<string, Arrow>

  // Index de performance (calcules, pas persistes)
  arrowsBySource: Record<string, string[]>
  arrowsByTarget: Record<string, string[]>
  blocksByType: Record<string, string[]>

  // Undo/redo
  undoStack: Array<{ blocks: Record<string, Block>; arrows: Record<string, Arrow> }>
  redoStack: Array<{ blocks: Record<string, Block>; arrows: Record<string, Arrow> }>
}

interface GraphActions {
  // === Block CRUD ===
  createBlock(properties?: PropertyMap): string
  updateBlock(id: string, properties: PropertyMap): void
  mergeBlockProperties(id: string, updates: PropertyMap): void
  deleteBlock(id: string): void
  duplicateBlock(id: string): string | null

  // === Arrow CRUD ===
  createArrow(source: string, target: string, properties?: PropertyMap): string
  updateArrow(id: string, properties: PropertyMap): void
  deleteArrow(id: string): void

  // === Queries ===
  getBlock(id: string): Block | undefined
  getArrow(id: string): Arrow | undefined
  getArrowsFrom(blockId: string): Arrow[]
  getArrowsTo(blockId: string): Arrow[]
  getArrowsFor(blockId: string): Arrow[]
  getArrowsBetween(sourceId: string, targetId: string): Arrow[]
  getNeighbors(blockId: string, nature?: string): Block[]
  query(filter: QueryFilter): Block[]

  // === Bulk ===
  importData(blocks: Block[], arrows: Arrow[]): void

  // === Undo/Redo ===
  pushUndo(): void
  undo(): void
  redo(): void

  // === Persistence ===
  save(): void
  load(): Promise<void>
}

type GraphStore = GraphState & GraphActions

// === Index builders ===

function buildArrowsBySource(arrows: Record<string, Arrow>): Record<string, string[]> {
  const index: Record<string, string[]> = {}
  for (const arrow of Object.values(arrows)) {
    if (!index[arrow.source]) index[arrow.source] = []
    index[arrow.source].push(arrow.id)
  }
  return index
}

function buildArrowsByTarget(arrows: Record<string, Arrow>): Record<string, string[]> {
  const index: Record<string, string[]> = {}
  for (const arrow of Object.values(arrows)) {
    if (!index[arrow.target]) index[arrow.target] = []
    index[arrow.target].push(arrow.id)
  }
  return index
}

function buildBlocksByType(blocks: Record<string, Block>): Record<string, string[]> {
  const index: Record<string, string[]> = {}
  for (const block of Object.values(blocks)) {
    const type = getType(block)
    if (!index[type]) index[type] = []
    index[type].push(block.id)
  }
  return index
}

function rebuildIndexes(blocks: Record<string, Block>, arrows: Record<string, Arrow>) {
  return {
    arrowsBySource: buildArrowsBySource(arrows),
    arrowsByTarget: buildArrowsByTarget(arrows),
    blocksByType: buildBlocksByType(blocks),
  }
}

// === Savers debounces ===

// Sauvegarde complete (fallback localStorage ou bulk)
const debouncedSave = createDebouncedSaver<{ blocks: Record<string, Block>; arrows: Record<string, Arrow> }>(
  async (data) => {
    if (!getVaultPath()) {
      // Mode web : fallback localStorage
      saveGraphToLocalStorage(data)
    } else {
      await saveGraph(data)
    }
  }
)

// Sauvegarde incrementale d'un seul bloc (Tauri)
const debouncedBlockSave = createDebouncedSaver<Block>(
  (block) => saveBlock(block),
  200
)

// Sauvegarde des arrows (debouncee)
const debouncedArrowsSave = createDebouncedSaver<Record<string, Arrow>>(
  (arrows) => saveArrows(arrows),
  300
)

// === Le Store ===

const MAX_UNDO = 50

export const useGraphStore = create<GraphStore>()(
  subscribeWithSelector((set, get) => ({
    // State
    blocks: {},
    arrows: {},
    arrowsBySource: {},
    arrowsByTarget: {},
    blocksByType: {},
    undoStack: [],
    redoStack: [],

    // === Block CRUD ===

    createBlock(properties = {}) {
      const id = uuidv4()
      const now = new Date().toISOString()
      const block: Block = {
        id,
        properties: { ...properties },
        createdAt: now,
        updatedAt: now,
      }

      // Si c'est un flux, ajouter la date de capture
      if (properties[P.TYPE] === 'flux' && !properties[P.CAPTURED_AT]) {
        block.properties[P.CAPTURED_AT] = now
      }

      set(state => {
        const newBlocks = { ...state.blocks, [id]: block }
        const indexes = rebuildIndexes(newBlocks, state.arrows)
        // Sauvegarde incrementale : juste ce bloc
        if (getVaultPath()) {
          debouncedBlockSave(block)
        } else {
          debouncedSave({ blocks: newBlocks, arrows: state.arrows })
        }
        return { blocks: newBlocks, ...indexes }
      })

      return id
    },

    updateBlock(id, properties) {
      set(state => {
        const existing = state.blocks[id]
        if (!existing) return state

        const updated: Block = {
          ...existing,
          properties: { ...properties },
          updatedAt: new Date().toISOString(),
        }

        const newBlocks = { ...state.blocks, [id]: updated }
        const indexes = rebuildIndexes(newBlocks, state.arrows)
        if (getVaultPath()) {
          debouncedBlockSave(updated)
        } else {
          debouncedSave({ blocks: newBlocks, arrows: state.arrows })
        }
        return { blocks: newBlocks, ...indexes }
      })
    },

    mergeBlockProperties(id, updates) {
      set(state => {
        const existing = state.blocks[id]
        if (!existing) return state

        const updated: Block = {
          ...existing,
          properties: { ...existing.properties, ...updates },
          updatedAt: new Date().toISOString(),
        }

        const newBlocks = { ...state.blocks, [id]: updated }
        const indexes = rebuildIndexes(newBlocks, state.arrows)
        if (getVaultPath()) {
          debouncedBlockSave(updated)
        } else {
          debouncedSave({ blocks: newBlocks, arrows: state.arrows })
        }
        return { blocks: newBlocks, ...indexes }
      })
    },

    deleteBlock(id) {
      // Supprimer le fichier sur disque
      if (getVaultPath()) {
        deleteBlockFile(id).catch(err => console.warn('[TRAME] Erreur suppression fichier:', err))
      }

      set(state => {
        const { [id]: _, ...remainingBlocks } = state.blocks

        // Cascade : supprimer toutes les fleches connectees
        const connectedArrowIds = new Set<string>()
        const sourceArrows = state.arrowsBySource[id] ?? []
        const targetArrows = state.arrowsByTarget[id] ?? []
        for (const aid of sourceArrows) connectedArrowIds.add(aid)
        for (const aid of targetArrows) connectedArrowIds.add(aid)

        const remainingArrows = { ...state.arrows }
        for (const aid of connectedArrowIds) {
          delete remainingArrows[aid]
        }

        const indexes = rebuildIndexes(remainingBlocks, remainingArrows)
        if (getVaultPath()) {
          debouncedArrowsSave(remainingArrows)
        } else {
          debouncedSave({ blocks: remainingBlocks, arrows: remainingArrows })
        }
        return { blocks: remainingBlocks, arrows: remainingArrows, ...indexes }
      })
    },

    duplicateBlock(id) {
      const state = get()
      const original = state.blocks[id]
      if (!original) return null

      const newId = uuidv4()
      const now = new Date().toISOString()
      const title = (original.properties[P.TITLE] as string) ?? ''
      const duplicate: Block = {
        id: newId,
        properties: {
          ...original.properties,
          [P.TITLE]: title ? `${title} (copie)` : 'Sans titre (copie)',
        },
        createdAt: now,
        updatedAt: now,
      }

      set(state => {
        const newBlocks = { ...state.blocks, [newId]: duplicate }
        const indexes = rebuildIndexes(newBlocks, state.arrows)
        debouncedSave({ blocks: newBlocks, arrows: state.arrows })
        return { blocks: newBlocks, ...indexes }
      })

      return newId
    },

    // === Arrow CRUD ===

    createArrow(source, target, properties = {}) {
      const id = uuidv4()
      const now = new Date().toISOString()
      const arrow: Arrow = {
        id,
        source,
        target,
        properties: { ...properties },
        createdAt: now,
        updatedAt: now,
      }

      set(state => {
        // Verifier que source et target existent
        if (!state.blocks[source] || !state.blocks[target]) {
          console.warn(`[TRAME] createArrow: bloc source (${source}) ou target (${target}) inexistant`)
          return state
        }

        const newArrows = { ...state.arrows, [id]: arrow }
        const indexes = rebuildIndexes(state.blocks, newArrows)
        if (getVaultPath()) {
          debouncedArrowsSave(newArrows)
        } else {
          debouncedSave({ blocks: state.blocks, arrows: newArrows })
        }
        return { arrows: newArrows, ...indexes }
      })

      return id
    },

    updateArrow(id, properties) {
      set(state => {
        const existing = state.arrows[id]
        if (!existing) return state

        const updated: Arrow = {
          ...existing,
          properties: { ...existing.properties, ...properties },
          updatedAt: new Date().toISOString(),
        }

        const newArrows = { ...state.arrows, [id]: updated }
        const indexes = rebuildIndexes(state.blocks, newArrows)
        if (getVaultPath()) {
          debouncedArrowsSave(newArrows)
        } else {
          debouncedSave({ blocks: state.blocks, arrows: newArrows })
        }
        return { arrows: newArrows, ...indexes }
      })
    },

    deleteArrow(id) {
      set(state => {
        const { [id]: _, ...remainingArrows } = state.arrows
        const indexes = rebuildIndexes(state.blocks, remainingArrows)
        if (getVaultPath()) {
          debouncedArrowsSave(remainingArrows)
        } else {
          debouncedSave({ blocks: state.blocks, arrows: remainingArrows })
        }
        return { arrows: remainingArrows, ...indexes }
      })
    },

    // === Queries ===

    getBlock(id) {
      return get().blocks[id]
    },

    getArrow(id) {
      return get().arrows[id]
    },

    getArrowsFrom(blockId) {
      const state = get()
      const ids = state.arrowsBySource[blockId] ?? []
      return ids.map(id => state.arrows[id]).filter(Boolean)
    },

    getArrowsTo(blockId) {
      const state = get()
      const ids = state.arrowsByTarget[blockId] ?? []
      return ids.map(id => state.arrows[id]).filter(Boolean)
    },

    getArrowsFor(blockId) {
      const state = get()
      const fromIds = state.arrowsBySource[blockId] ?? []
      const toIds = state.arrowsByTarget[blockId] ?? []
      const allIds = new Set([...fromIds, ...toIds])
      return Array.from(allIds).map(id => state.arrows[id]).filter(Boolean)
    },

    getArrowsBetween(sourceId, targetId) {
      const state = get()
      const fromIds = state.arrowsBySource[sourceId] ?? []
      return fromIds
        .map(id => state.arrows[id])
        .filter(a => a && a.target === targetId)
    },

    getNeighbors(blockId, nature?) {
      const state = get()
      const arrows = get().getArrowsFor(blockId)

      const neighborIds = new Set<string>()
      for (const arrow of arrows) {
        if (nature && arrow.properties.nature !== nature) continue
        const otherId = arrow.source === blockId ? arrow.target : arrow.source
        neighborIds.add(otherId)
      }

      return Array.from(neighborIds)
        .map(id => state.blocks[id])
        .filter(Boolean)
    },

    query(filter) {
      return executeQuery(get().blocks, filter)
    },

    // === Bulk ===

    importData(blocks, arrows) {
      set(state => {
        const newBlocks = { ...state.blocks }
        for (const block of blocks) {
          newBlocks[block.id] = block
        }

        const newArrows = { ...state.arrows }
        for (const arrow of arrows) {
          newArrows[arrow.id] = arrow
        }

        const indexes = rebuildIndexes(newBlocks, newArrows)
        debouncedSave({ blocks: newBlocks, arrows: newArrows })
        return { blocks: newBlocks, arrows: newArrows, ...indexes }
      })
    },

    // === Undo/Redo ===

    pushUndo() {
      set(state => {
        const snapshot = {
          blocks: JSON.parse(JSON.stringify(state.blocks)),
          arrows: JSON.parse(JSON.stringify(state.arrows)),
        }
        const stack = [...state.undoStack, snapshot]
        if (stack.length > MAX_UNDO) stack.shift()
        return { undoStack: stack, redoStack: [] }
      })
    },

    undo() {
      set(state => {
        if (state.undoStack.length === 0) return state

        const currentSnapshot = {
          blocks: JSON.parse(JSON.stringify(state.blocks)),
          arrows: JSON.parse(JSON.stringify(state.arrows)),
        }

        const newStack = [...state.undoStack]
        const previous = newStack.pop()!

        const indexes = rebuildIndexes(previous.blocks, previous.arrows)
        debouncedSave({ blocks: previous.blocks, arrows: previous.arrows })

        return {
          blocks: previous.blocks,
          arrows: previous.arrows,
          undoStack: newStack,
          redoStack: [...state.redoStack, currentSnapshot],
          ...indexes,
        }
      })
    },

    redo() {
      set(state => {
        if (state.redoStack.length === 0) return state

        const currentSnapshot = {
          blocks: JSON.parse(JSON.stringify(state.blocks)),
          arrows: JSON.parse(JSON.stringify(state.arrows)),
        }

        const newStack = [...state.redoStack]
        const next = newStack.pop()!

        const indexes = rebuildIndexes(next.blocks, next.arrows)
        debouncedSave({ blocks: next.blocks, arrows: next.arrows })

        return {
          blocks: next.blocks,
          arrows: next.arrows,
          undoStack: [...state.undoStack, currentSnapshot],
          redoStack: newStack,
          ...indexes,
        }
      })
    },

    // === Persistence ===

    save() {
      const { blocks, arrows } = get()
      saveGraph({ blocks, arrows }).catch(err => {
        console.error('[TRAME] Erreur sauvegarde manuelle:', err)
      })
    },

    async load() {
      const data = await loadGraph()
      const indexes = rebuildIndexes(data.blocks, data.arrows)
      set({
        blocks: data.blocks,
        arrows: data.arrows,
        ...indexes,
      })
    },
  }))
)
