// ============================================================
// TRAME v2 — Modele de donnees fondamental
// "Tout est un Bloc"
// ============================================================

// === Types de valeurs pour les proprietes ===

export type PropertyValue =
  | string
  | number
  | boolean
  | null
  | string[]
  | { [key: string]: PropertyValue }

export type PropertyMap = { [key: string]: PropertyValue }

// === Block : la primitive universelle ===

export interface Block {
  id: string           // UUID v4
  properties: PropertyMap
  createdAt: string    // ISO 8601
  updatedAt: string    // ISO 8601
}

// === Arrow : un morphisme (relation dirigee entre deux Blocs) ===

export interface Arrow {
  id: string           // UUID v4
  source: string       // Block ID
  target: string       // Block ID
  properties: PropertyMap
  createdAt: string    // ISO 8601
  updatedAt: string    // ISO 8601
}

// === Conventions de proprietes ===
// Constantes pour eviter les magic strings.
// Pas impose par le type system — juste des conventions.

/** Proprietes bien connues pour les Blocs */
export const P = {
  // -- Commun --
  TITLE: 'title',
  CONTENT: 'content',
  TYPE: 'type',
  ICON: 'icon',
  COLOR: 'color',
  ARCHIVED: 'archived',
  PINNED: 'pinned',

  // -- Contexte de capture --
  CAPTURED_AT: 'capturedAt',
  SOURCE: 'source',
  SOURCE_URL: 'sourceUrl',
  MOOD: 'mood',
  LOCATION: 'location',
  DEVICE: 'device',
  INTENTIONALITY: 'intentionality',

  // -- Tache --
  STATUS: 'status',
  PRIORITY: 'priority',
  DUE_DATE: 'dueDate',
  QUADRANT: 'quadrant',
  COMPLETED_AT: 'completedAt',

  // -- Canvas / Spatial --
  X: 'x',
  Y: 'y',
  WIDTH: 'width',
  HEIGHT: 'height',
  PARENT_ID: 'parentId',
  CHILDREN_IDS: 'childrenIds',
  DSRP_TYPE: 'dsrpType',
  COLLAPSED: 'collapsed',
  LOCKED: 'locked',
  CHILD_LAYOUT: 'childLayout',
  OPACITY: 'opacity',

  // -- SRS --
  SRS_LEVEL: 'srsLevel',
  SRS_EASE: 'srsEase',
  SRS_INTERVAL: 'srsInterval',
  SRS_NEXT_REVIEW: 'srsNextReview',
  SRS_LAST_REVIEWED: 'srsLastReviewed',
} as const

/** Proprietes bien connues pour les Arrows */
export const A = {
  NATURE: 'nature',
  LABEL: 'label',
  DIRECTION: 'direction',
  WEIGHT: 'weight',
  STYLE: 'style',
  COLOR: 'color',
  ORIGIN: 'origin',       // 'wikilink' | 'manual' | 'canvas' — traçabilite
  SUB_LABEL: 'subLabel',
  CONTENT: 'content',
} as const

// === Systeme de requetes ===

export type FilterOperator =
  | 'eq'
  | 'neq'
  | 'contains'
  | 'not_contains'
  | 'gt'
  | 'lt'
  | 'gte'
  | 'lte'
  | 'exists'
  | 'not_exists'
  | 'in'
  | 'starts_with'

export interface PropertyFilter {
  key: string
  operator: FilterOperator
  value: PropertyValue
}

export interface QuerySort {
  key: string
  direction: 'asc' | 'desc'
}

export interface QueryFilter {
  where?: PropertyFilter[]
  orderBy?: QuerySort
  limit?: number
  offset?: number
}

// === Helpers d'acces aux proprietes ===

export function getTitle(block: Block): string {
  return (block.properties[P.TITLE] as string) ?? 'Sans titre'
}

export function getContent(block: Block): string {
  return (block.properties[P.CONTENT] as string) ?? ''
}

export function getType(block: Block): string {
  return (block.properties[P.TYPE] as string) ?? 'note'
}

export function isArchived(block: Block): boolean {
  return block.properties[P.ARCHIVED] === true
}

export function isPinned(block: Block): boolean {
  return block.properties[P.PINNED] === true
}

export function getColor(block: Block): string | undefined {
  return block.properties[P.COLOR] as string | undefined
}

export function getDsrpType(block: Block): string | undefined {
  return block.properties[P.DSRP_TYPE] as string | undefined
}

// === Helpers d'acces aux proprietes Arrow ===

export function getArrowNature(arrow: Arrow): string {
  return (arrow.properties[A.NATURE] as string) ?? ''
}

export function getArrowLabel(arrow: Arrow): string {
  return (arrow.properties[A.LABEL] as string) ?? ''
}

export function getArrowOrigin(arrow: Arrow): string {
  return (arrow.properties[A.ORIGIN] as string) ?? 'manual'
}
