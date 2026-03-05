// ============================================================
// TRAME v2 — Hook reactif pour requetes sur les blocs
// ============================================================

import { useMemo } from 'react'
import { useGraphStore } from '@/store/useGraphStore'
import { executeQuery } from '@/lib/query'
import type { QueryFilter } from '@/types/block'

/** Retourne les blocs correspondant a un filtre, reactif aux changements */
export function useBlocksByQuery(filter: QueryFilter) {
  const blocks = useGraphStore(state => state.blocks)
  return useMemo(() => executeQuery(blocks, filter), [blocks, filter])
}

/** Retourne tous les blocs d'un type donne */
export function useBlocksByType(type: string) {
  const blocks = useGraphStore(state => state.blocks)
  const blocksByType = useGraphStore(state => state.blocksByType)

  return useMemo(() => {
    const ids = blocksByType[type] ?? []
    return ids.map(id => blocks[id]).filter(Boolean)
  }, [blocks, blocksByType, type])
}
