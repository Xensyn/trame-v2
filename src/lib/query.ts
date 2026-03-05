// ============================================================
// TRAME v2 — Moteur de requetes sur properties
// Filtre, trie et pagine les blocs par leurs proprietes
// ============================================================

import type { Block, QueryFilter, PropertyFilter, PropertyValue } from '@/types/block'

/** Execute une requete sur un ensemble de blocs */
export function executeQuery(
  blocks: Record<string, Block>,
  filter: QueryFilter
): Block[] {
  let results = Object.values(blocks)

  // Filtres WHERE (AND logic)
  if (filter.where && filter.where.length > 0) {
    for (const f of filter.where) {
      results = results.filter(block => matchFilter(block, f))
    }
  }

  // Tri
  if (filter.orderBy) {
    const { key, direction } = filter.orderBy
    results.sort((a, b) => {
      const va = resolveProperty(a, key)
      const vb = resolveProperty(b, key)
      const cmp = compareValues(va, vb)
      return direction === 'asc' ? cmp : -cmp
    })
  }

  // Pagination
  if (filter.offset && filter.offset > 0) {
    results = results.slice(filter.offset)
  }
  if (filter.limit && filter.limit > 0) {
    results = results.slice(0, filter.limit)
  }

  return results
}

/** Resout une propriete d'un bloc (supporte les cles speciales createdAt, updatedAt) */
function resolveProperty(block: Block, key: string): PropertyValue {
  if (key === 'createdAt') return block.createdAt
  if (key === 'updatedAt') return block.updatedAt
  if (key === 'id') return block.id
  return block.properties[key] ?? null
}

/** Verifie si un bloc correspond a un filtre */
function matchFilter(block: Block, filter: PropertyFilter): boolean {
  const value = resolveProperty(block, filter.key)

  switch (filter.operator) {
    case 'eq':
      return value === filter.value

    case 'neq':
      return value !== filter.value

    case 'exists':
      return value !== undefined && value !== null

    case 'not_exists':
      return value === undefined || value === null

    case 'contains':
      if (typeof value === 'string' && typeof filter.value === 'string') {
        return value.toLowerCase().includes(filter.value.toLowerCase())
      }
      if (Array.isArray(value) && typeof filter.value === 'string') {
        return value.some(v =>
          typeof v === 'string' && v.toLowerCase().includes(filter.value!.toString().toLowerCase())
        )
      }
      return false

    case 'not_contains':
      if (typeof value === 'string' && typeof filter.value === 'string') {
        return !value.toLowerCase().includes(filter.value.toLowerCase())
      }
      if (Array.isArray(value) && typeof filter.value === 'string') {
        return !value.some(v =>
          typeof v === 'string' && v.toLowerCase().includes(filter.value!.toString().toLowerCase())
        )
      }
      return true

    case 'gt':
      return typeof value === 'number' && typeof filter.value === 'number' && value > filter.value

    case 'lt':
      return typeof value === 'number' && typeof filter.value === 'number' && value < filter.value

    case 'gte':
      return typeof value === 'number' && typeof filter.value === 'number' && value >= filter.value

    case 'lte':
      return typeof value === 'number' && typeof filter.value === 'number' && value <= filter.value

    case 'in':
      if (Array.isArray(filter.value)) {
        return (filter.value as PropertyValue[]).includes(value)
      }
      return false

    case 'starts_with':
      return typeof value === 'string' && typeof filter.value === 'string'
        && value.toLowerCase().startsWith(filter.value.toLowerCase())

    default:
      return true
  }
}

/** Compare deux valeurs pour le tri */
function compareValues(a: PropertyValue, b: PropertyValue): number {
  // Null/undefined en dernier
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1

  // Meme type : comparaison directe
  if (typeof a === 'string' && typeof b === 'string') {
    return a.localeCompare(b, 'fr')
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return (a ? 1 : 0) - (b ? 1 : 0)
  }

  // Types differents : convertir en string
  return String(a).localeCompare(String(b), 'fr')
}
