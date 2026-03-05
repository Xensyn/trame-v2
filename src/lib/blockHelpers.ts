// ============================================================
// TRAME v2 — Typed helpers et templates de creation rapide
// Type safety par-dessus le property bag generique
// ============================================================

import type { Block, PropertyMap } from '@/types/block'
import { P } from '@/types/block'

// === Type guards ===

export function isNote(block: Block): boolean {
  const t = block.properties[P.TYPE]
  return t === 'note' || t === undefined
}

export function isTask(block: Block): boolean {
  return block.properties[P.TYPE] === 'task'
}

export function isTag(block: Block): boolean {
  return block.properties[P.TYPE] === 'tag'
}

export function isCanvas(block: Block): boolean {
  return block.properties[P.TYPE] === 'canvas'
}

export function isFlux(block: Block): boolean {
  return block.properties[P.TYPE] === 'flux'
}

export function isCanvasNode(block: Block): boolean {
  // Un bloc est un noeud canvas s'il a des coordonnees spatiales
  return block.properties[P.X] !== undefined && block.properties[P.Y] !== undefined
}

// === Templates de creation rapide ===

export interface BlockTemplate {
  id: string
  name: string
  icon: string
  description: string
  color: string
  defaultProperties: PropertyMap
}

export const QUICK_TEMPLATES: BlockTemplate[] = [
  {
    id: 'tpl-note',
    name: 'Note',
    icon: '📝',
    description: 'Note libre',
    color: '#3b82f6',
    defaultProperties: {
      [P.TYPE]: 'note',
      [P.TITLE]: '',
      [P.CONTENT]: '',
    },
  },
  {
    id: 'tpl-task',
    name: 'Tache',
    icon: '✅',
    description: 'Tache avec statut et priorite',
    color: '#ef4444',
    defaultProperties: {
      [P.TYPE]: 'task',
      [P.TITLE]: '',
      [P.STATUS]: 'todo',
      [P.PRIORITY]: 'medium',
    },
  },
  {
    id: 'tpl-flux',
    name: 'Capture',
    icon: '⚡',
    description: 'Capture rapide datee',
    color: '#f59e0b',
    defaultProperties: {
      [P.TYPE]: 'flux',
      [P.TITLE]: '',
      [P.CONTENT]: '',
      [P.CAPTURED_AT]: '', // Rempli au moment de la creation
    },
  },
  {
    id: 'tpl-tag',
    name: 'Tag',
    icon: '🏷️',
    description: 'Etiquette reutilisable',
    color: '#06b6d4',
    defaultProperties: {
      [P.TYPE]: 'tag',
      [P.TITLE]: '',
      [P.COLOR]: '#6b7280',
    },
  },
  {
    id: 'tpl-canvas',
    name: 'Canvas DSRP',
    icon: '🗺️',
    description: 'Espace de pensee visuelle',
    color: '#8b5cf6',
    defaultProperties: {
      [P.TYPE]: 'canvas',
      [P.TITLE]: 'Nouveau canvas',
    },
  },
  {
    id: 'tpl-blank',
    name: 'Personnalise',
    icon: '⬜',
    description: 'Bloc vide, proprietes libres',
    color: '#6b7280',
    defaultProperties: {
      [P.TITLE]: '',
    },
  },
]

// === Couleurs par type ===

export const TYPE_COLORS: Record<string, string> = {
  note: '#3b82f6',
  task: '#ef4444',
  flux: '#f59e0b',
  tag: '#06b6d4',
  canvas: '#8b5cf6',
  prisme: '#a855f7',
  fil: '#10b981',
  nexus: '#f97316',
  dialogue: '#ec4899',
  ressource: '#0891b2',
  objectif: '#f97316',
  projet: '#84cc16',
}

/** Retourne la couleur associee au type d'un bloc */
export function getBlockColor(block: Block): string {
  // Couleur explicite sur le bloc
  const explicit = block.properties[P.COLOR] as string | undefined
  if (explicit) return explicit

  // Couleur par type
  const type = (block.properties[P.TYPE] as string) ?? 'note'
  return TYPE_COLORS[type] ?? '#6b7280'
}

// === DSRP ===

export type DSRPType = 'D' | 'S' | 'R' | 'P' | 'G'

export const DSRP_COLORS: Record<DSRPType, { border: string; bg: string; label: string }> = {
  D: { border: '#10b981', bg: '#1a3a2a', label: 'Distinction' },
  S: { border: '#10b981', bg: '#1a3a2a', label: 'Systeme' },
  R: { border: '#f97316', bg: '#3a2a1a', label: 'Relation' },
  P: { border: '#8b5cf6', bg: '#2d1a3a', label: 'Perspective' },
  G: { border: '#6b7280', bg: '#2a2a2a', label: 'Groupe' },
}

export const DSRP_DUALITIES: Record<DSRPType, [string, string]> = {
  D: ['tout', 'parties'],
  S: ['tout', 'parties'],
  R: ['action', 'reaction'],
  P: ['point de vue', 'ce qui est vu'],
  G: ['ensemble', 'membres'],
}
