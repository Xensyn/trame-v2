// ============================================================
// TRAME v2 — Persistence IndexedDB
// Stockage principal : IndexedDB via idb
// localStorage uniquement pour le theme (anti-flash)
// ============================================================

import { openDB, type IDBPDatabase } from 'idb'
import type { Block, Arrow } from '@/types/block'
import type { Workspace } from '@/types/layout'

const DB_NAME = 'trame-v2'
const DB_VERSION = 1

interface TrameDB {
  graph: {
    key: string
    value: {
      id: string
      blocks: Record<string, Block>
      arrows: Record<string, Arrow>
    }
  }
  layout: {
    key: string
    value: {
      id: string
      workspaces: Workspace[]
      activeWorkspaceId: string
    }
  }
}

let db: IDBPDatabase<TrameDB> | null = null

/** Initialise la base IndexedDB. A appeler au demarrage. */
export async function initDB(): Promise<void> {
  db = await openDB<TrameDB>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains('graph')) {
        database.createObjectStore('graph', { keyPath: 'id' })
      }
      if (!database.objectStoreNames.contains('layout')) {
        database.createObjectStore('layout', { keyPath: 'id' })
      }
    },
  })
}

function getDB(): IDBPDatabase<TrameDB> {
  if (!db) throw new Error('DB non initialisee. Appeler initDB() d\'abord.')
  return db
}

// === Graph (blocks + arrows) ===

export interface GraphData {
  blocks: Record<string, Block>
  arrows: Record<string, Arrow>
}

export async function saveGraph(data: GraphData): Promise<void> {
  const database = getDB()
  await database.put('graph', {
    id: 'main',
    blocks: data.blocks,
    arrows: data.arrows,
  })
}

export async function loadGraph(): Promise<GraphData> {
  const database = getDB()
  const result = await database.get('graph', 'main')
  if (result) {
    return { blocks: result.blocks, arrows: result.arrows }
  }
  return { blocks: {}, arrows: {} }
}

// === Layout (workspaces) ===

export interface LayoutData {
  workspaces: Workspace[]
  activeWorkspaceId: string
}

export async function saveLayout(data: LayoutData): Promise<void> {
  const database = getDB()
  await database.put('layout', {
    id: 'main',
    workspaces: data.workspaces,
    activeWorkspaceId: data.activeWorkspaceId,
  })
}

export async function loadLayout(): Promise<LayoutData | null> {
  const database = getDB()
  const result = await database.get('layout', 'main')
  if (result) {
    return {
      workspaces: result.workspaces,
      activeWorkspaceId: result.activeWorkspaceId,
    }
  }
  return null
}

// === Debounced saver ===

export function createDebouncedSaver<T>(
  saveFn: (data: T) => Promise<void>,
  delayMs: number = 300
): (data: T) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null
  return (data: T) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => {
      saveFn(data).catch(err => {
        console.error('[TRAME] Erreur de sauvegarde IDB:', err)
      })
    }, delayMs)
  }
}
