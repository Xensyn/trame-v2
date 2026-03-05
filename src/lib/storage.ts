// ============================================================
// TRAME v2 — Persistence Filesystem (Vault local)
//
// Chaque bloc = un fichier .md avec YAML frontmatter
// Les arrows = un fichier .trame/arrows.json
// La config = un fichier .trame/config.json
//
// Structure du vault :
//   Mon Vault/
//     blocs/
//       <id>.md        ← un fichier par bloc
//     .trame/
//       arrows.json    ← toutes les fleches
//       config.json    ← workspaces, preferences
// ============================================================

import type { Block, Arrow, PropertyMap } from '@/types/block'
import type { Workspace } from '@/types/layout'
import { P } from '@/types/block'

// === Detection Tauri ===

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

// === Imports Tauri (dynamiques pour ne pas casser le mode web) ===

async function getTauriFs() {
  const { readTextFile, writeTextFile, mkdir, readDir, exists, remove } = await import('@tauri-apps/plugin-fs')
  return { readTextFile, writeTextFile, mkdir, readDir, exists, remove }
}

async function getTauriDialog() {
  const { open } = await import('@tauri-apps/plugin-dialog')
  return { open }
}

// === Chemin du vault ===

let currentVaultPath: string | null = null

export function getVaultPath(): string | null {
  return currentVaultPath
}

export function setVaultPath(path: string) {
  currentVaultPath = path
  localStorage.setItem('trame-vault-path', path)
}

export function getSavedVaultPath(): string | null {
  return localStorage.getItem('trame-vault-path')
}

// === Selection du vault ===

export async function selectVaultFolder(): Promise<string | null> {
  if (!isTauri()) return null
  const { open } = await getTauriDialog()
  const selected = await open({
    directory: true,
    title: 'Choisir le dossier du vault TRAME',
  })
  if (typeof selected === 'string') {
    return selected
  }
  return null
}

// === Initialisation du vault ===

export async function initVault(vaultPath: string): Promise<void> {
  if (!isTauri()) return

  const fs = await getTauriFs()
  currentVaultPath = vaultPath

  // Creer la structure si elle n'existe pas
  const blocsDir = `${vaultPath}/blocs`
  const trameDir = `${vaultPath}/.trame`

  if (!(await fs.exists(blocsDir))) {
    await fs.mkdir(blocsDir, { recursive: true })
  }
  if (!(await fs.exists(trameDir))) {
    await fs.mkdir(trameDir, { recursive: true })
  }

  // Creer arrows.json s'il n'existe pas
  const arrowsPath = `${trameDir}/arrows.json`
  if (!(await fs.exists(arrowsPath))) {
    await fs.writeTextFile(arrowsPath, '{}')
  }

  // Creer config.json s'il n'existe pas
  const configPath = `${trameDir}/config.json`
  if (!(await fs.exists(configPath))) {
    await fs.writeTextFile(configPath, JSON.stringify({
      workspaces: [],
      activeWorkspaceId: '',
    }, null, 2))
  }
}

// === Serialization : Block ↔ Markdown+YAML ===

/**
 * Convertit un Block en fichier Markdown avec YAML frontmatter.
 *
 * ---
 * id: abc-123
 * type: note
 * title: Mon titre
 * pinned: false
 * createdAt: 2026-03-05T10:00:00Z
 * updatedAt: 2026-03-05T10:00:00Z
 * ---
 *
 * Contenu markdown ici...
 */
export function blockToMarkdown(block: Block): string {
  // Separer content des autres proprietes
  const { content, ...otherProps } = block.properties as Record<string, unknown>

  // Construire le frontmatter
  const frontmatter: Record<string, unknown> = {
    id: block.id,
    ...otherProps,
    createdAt: block.createdAt,
    updatedAt: block.updatedAt,
  }

  // YAML simple (sans dependance)
  const yamlLines = serializeYaml(frontmatter)
  const bodyContent = (content as string) ?? ''

  return `---\n${yamlLines}---\n\n${bodyContent}`
}

/**
 * Parse un fichier Markdown+YAML en Block.
 */
export function markdownToBlock(fileContent: string): Block {
  const { frontmatter, content } = parseFrontmatter(fileContent)

  const id = (frontmatter.id as string) ?? ''
  const createdAt = (frontmatter.createdAt as string) ?? new Date().toISOString()
  const updatedAt = (frontmatter.updatedAt as string) ?? new Date().toISOString()

  // Construire les proprietes (tout sauf id, createdAt, updatedAt)
  const properties: PropertyMap = {}
  for (const [key, value] of Object.entries(frontmatter)) {
    if (key === 'id' || key === 'createdAt' || key === 'updatedAt') continue
    properties[key] = value as PropertyMap[string]
  }

  // Ajouter le contenu
  if (content.trim()) {
    properties[P.CONTENT] = content.trim()
  }

  return { id, properties, createdAt, updatedAt }
}

// === YAML serializer/parser simple (pas de dep externe) ===

function serializeYaml(obj: Record<string, unknown>, indent: number = 0): string {
  const prefix = '  '.repeat(indent)
  let result = ''

  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) continue

    if (Array.isArray(value)) {
      if (value.length === 0) {
        result += `${prefix}${key}: []\n`
      } else {
        result += `${prefix}${key}:\n`
        for (const item of value) {
          if (typeof item === 'object' && item !== null) {
            result += `${prefix}  - \n${serializeYaml(item as Record<string, unknown>, indent + 2)}`
          } else {
            result += `${prefix}  - ${yamlValue(item)}\n`
          }
        }
      }
    } else if (typeof value === 'object') {
      result += `${prefix}${key}:\n${serializeYaml(value as Record<string, unknown>, indent + 1)}`
    } else {
      result += `${prefix}${key}: ${yamlValue(value)}\n`
    }
  }

  return result
}

function yamlValue(v: unknown): string {
  if (typeof v === 'string') {
    // Echapper si necessaire
    if (v === '' || v.includes(':') || v.includes('#') || v.includes('\n') ||
        v.startsWith('"') || v.startsWith("'") || v === 'true' || v === 'false' ||
        v === 'null' || /^\d/.test(v)) {
      return JSON.stringify(v)
    }
    return v
  }
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'number') return String(v)
  return JSON.stringify(v)
}

function parseFrontmatter(content: string): { frontmatter: Record<string, unknown>; content: string } {
  const fmRegex = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/
  const match = content.match(fmRegex)

  if (!match) {
    return { frontmatter: {}, content }
  }

  const yamlStr = match[1]
  const body = match[2] ?? ''
  const frontmatter = parseSimpleYaml(yamlStr)

  return { frontmatter, content: body }
}

function parseSimpleYaml(yaml: string): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  const lines = yaml.split('\n')
  let currentKey = ''
  let currentArray: unknown[] | null = null

  for (const line of lines) {
    // Ligne vide
    if (line.trim() === '') continue

    // Item de liste
    const arrayMatch = line.match(/^(\s*)- (.*)$/)
    if (arrayMatch && currentArray !== null) {
      currentArray.push(parseYamlValue(arrayMatch[2].trim()))
      continue
    }

    // Finaliser l'array precedent
    if (currentArray !== null) {
      result[currentKey] = currentArray
      currentArray = null
    }

    // Key: value
    const kvMatch = line.match(/^(\w[\w.-]*)\s*:\s*(.*)$/)
    if (kvMatch) {
      const key = kvMatch[1]
      const rawValue = kvMatch[2].trim()

      if (rawValue === '' || rawValue === undefined) {
        // Pourrait etre un objet ou un array — on traite comme array si le prochain est -
        currentKey = key
        currentArray = []
        continue
      }

      if (rawValue === '[]') {
        result[key] = []
      } else {
        result[key] = parseYamlValue(rawValue)
      }
    }
  }

  // Finaliser le dernier array
  if (currentArray !== null) {
    result[currentKey] = currentArray
  }

  return result
}

function parseYamlValue(v: string): unknown {
  if (v === 'true') return true
  if (v === 'false') return false
  if (v === 'null') return null

  // Nombre
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v)

  // String entre guillemets
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1)
  }

  // Inline array [a, b, c]
  if (v.startsWith('[') && v.endsWith(']')) {
    try { return JSON.parse(v) } catch { /* fallthrough */ }
  }

  return v
}

// === Lecture/Ecriture Vault ===

export interface GraphData {
  blocks: Record<string, Block>
  arrows: Record<string, Arrow>
}

export interface LayoutData {
  workspaces: Workspace[]
  activeWorkspaceId: string
}

/** Charge tous les blocs du vault */
export async function loadGraph(): Promise<GraphData> {
  if (!isTauri() || !currentVaultPath) {
    return loadGraphFallback()
  }

  const fs = await getTauriFs()
  const blocks: Record<string, Block> = {}
  const blocsDir = `${currentVaultPath}/blocs`

  try {
    const entries = await fs.readDir(blocsDir)
    for (const entry of entries) {
      if (entry.name?.endsWith('.md')) {
        try {
          const content = await fs.readTextFile(`${blocsDir}/${entry.name}`)
          const block = markdownToBlock(content)
          if (block.id) {
            blocks[block.id] = block
          }
        } catch (err) {
          console.warn(`[TRAME] Erreur lecture ${entry.name}:`, err)
        }
      }
    }
  } catch (err) {
    console.warn('[TRAME] Erreur lecture dossier blocs:', err)
  }

  // Charger les arrows
  const arrows: Record<string, Arrow> = {}
  try {
    const arrowsPath = `${currentVaultPath}/.trame/arrows.json`
    if (await fs.exists(arrowsPath)) {
      const arrowsContent = await fs.readTextFile(arrowsPath)
      const parsed = JSON.parse(arrowsContent)
      Object.assign(arrows, parsed)
    }
  } catch (err) {
    console.warn('[TRAME] Erreur lecture arrows:', err)
  }

  return { blocks, arrows }
}

/** Sauvegarde un seul bloc (ecriture incrementale, pas tout le vault) */
export async function saveBlock(block: Block): Promise<void> {
  if (!isTauri() || !currentVaultPath) {
    saveGraphFallback()
    return
  }

  const fs = await getTauriFs()
  const filePath = `${currentVaultPath}/blocs/${block.id}.md`
  const content = blockToMarkdown(block)
  await fs.writeTextFile(filePath, content)
}

/** Supprime un bloc du vault */
export async function deleteBlockFile(blockId: string): Promise<void> {
  if (!isTauri() || !currentVaultPath) return

  const fs = await getTauriFs()
  const filePath = `${currentVaultPath}/blocs/${blockId}.md`
  try {
    if (await fs.exists(filePath)) {
      await fs.remove(filePath)
    }
  } catch (err) {
    console.warn(`[TRAME] Erreur suppression ${blockId}:`, err)
  }
}

/** Sauvegarde toutes les arrows */
export async function saveArrows(arrows: Record<string, Arrow>): Promise<void> {
  if (!isTauri() || !currentVaultPath) {
    saveGraphFallback()
    return
  }

  const fs = await getTauriFs()
  const arrowsPath = `${currentVaultPath}/.trame/arrows.json`
  await fs.writeTextFile(arrowsPath, JSON.stringify(arrows, null, 2))
}

/** Sauvegarde complete (pour compat avec l'ancien API) */
export async function saveGraph(data: GraphData): Promise<void> {
  if (!isTauri() || !currentVaultPath) {
    saveGraphFallback()
    return
  }

  // Sauvegarder chaque bloc
  for (const block of Object.values(data.blocks)) {
    await saveBlock(block)
  }

  // Sauvegarder les arrows
  await saveArrows(data.arrows)
}

// === Layout ===

export async function saveLayout(data: LayoutData): Promise<void> {
  if (!isTauri() || !currentVaultPath) {
    localStorage.setItem('trame-layout', JSON.stringify(data))
    return
  }

  const fs = await getTauriFs()
  const configPath = `${currentVaultPath}/.trame/config.json`
  await fs.writeTextFile(configPath, JSON.stringify(data, null, 2))
}

export async function loadLayout(): Promise<LayoutData | null> {
  if (!isTauri() || !currentVaultPath) {
    const saved = localStorage.getItem('trame-layout')
    return saved ? JSON.parse(saved) : null
  }

  const fs = await getTauriFs()
  try {
    const configPath = `${currentVaultPath}/.trame/config.json`
    if (await fs.exists(configPath)) {
      const content = await fs.readTextFile(configPath)
      return JSON.parse(content)
    }
  } catch (err) {
    console.warn('[TRAME] Erreur lecture config:', err)
  }
  return null
}

// === Fallback web (localStorage) pour le dev sans Tauri ===

function loadGraphFallback(): GraphData {
  try {
    const saved = localStorage.getItem('trame-graph')
    if (saved) return JSON.parse(saved)
  } catch {}
  return { blocks: {}, arrows: {} }
}

function saveGraphFallback() {
  // On ne peut pas acceder au store ici directement,
  // on delegue au store de noter que le fallback est en mode localStorage
  // Le store appellera saveGraphToLocalStorage
}

export function saveGraphToLocalStorage(data: GraphData): void {
  try {
    localStorage.setItem('trame-graph', JSON.stringify(data))
  } catch (err) {
    console.warn('[TRAME] localStorage plein ou indisponible:', err)
  }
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
        console.error('[TRAME] Erreur de sauvegarde:', err)
      })
    }, delayMs)
  }
}

// === Init (remplacement de initDB) ===

export async function initStorage(): Promise<void> {
  // Rien a initialiser si on est en mode Tauri —
  // le vault sera init quand l'utilisateur en choisit un.
  // En mode web, localStorage est toujours disponible.
}
