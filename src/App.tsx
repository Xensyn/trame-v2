// ============================================================
// TRAME v2 — App Shell
// Ecran de selection de vault → Toolbar + Sidebar + Zone principale
// ============================================================

import { useEffect, useState, useCallback, useRef } from 'react'
import {
  Menu, X, Plus, Sun, Moon, ChevronLeft, ChevronRight,
  FileText, CheckSquare, Zap, Tag, Map, Square,
  FolderOpen, FolderPlus,
} from 'lucide-react'
import { useGraphStore } from '@/store/useGraphStore'
import { useUIStore } from '@/store/useUIStore'
import { useLayoutStore } from '@/store/useLayoutStore'
import { useIsMobile } from '@/hooks/useIsMobile'
import { P, getTitle, getType, isArchived, isPinned } from '@/types/block'
import { QUICK_TEMPLATES, getBlockColor } from '@/lib/blockHelpers'
import {
  getVaultPath, getSavedVaultPath, setVaultPath,
  selectVaultFolder, initVault,
} from '@/lib/storage'
import type { Block } from '@/types/block'

// === Detection Tauri ===

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

// === App Root ===

export default function App() {
  const [vaultReady, setVaultReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [vaultError, setVaultError] = useState<string | null>(null)

  // Au montage : verifier si un vault est deja configure
  useEffect(() => {
    async function checkVault() {
      if (!isTauri()) {
        // Mode web : pas de vault, utiliser localStorage directement
        setVaultReady(true)
        setLoading(false)
        // Charger depuis localStorage
        await useGraphStore.getState().load()
        await useLayoutStore.getState().load()
        return
      }

      // Mode Tauri : verifier le vault sauvegarde
      const savedPath = getSavedVaultPath()
      if (savedPath) {
        try {
          await initVault(savedPath)
          setVaultPath(savedPath)
          setVaultReady(true)
          // Charger les donnees du vault
          await useGraphStore.getState().load()
          await useLayoutStore.getState().load()
        } catch (err) {
          console.warn('[TRAME] Vault sauvegarde invalide, demander nouveau choix:', err)
        }
      }
      setLoading(false)
    }
    checkVault()
  }, [])

  // Callback quand l'utilisateur choisit un vault
  const handleVaultSelected = useCallback(async (path: string) => {
    setLoading(true)
    setVaultError(null)
    try {
      await initVault(path)
      setVaultPath(path)
      // Charger les donnees
      await useGraphStore.getState().load()
      await useLayoutStore.getState().load()
      setVaultReady(true)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error('[TRAME] Erreur initialisation vault:', err)
      setVaultError(`Erreur : ${msg}`)
    }
    setLoading(false)
  }, [])

  if (loading) {
    return <LoadingScreen />
  }

  if (!vaultReady) {
    return <VaultSelector onVaultSelected={handleVaultSelected} externalError={vaultError} />
  }

  return <AppShell />
}

// === Ecran de chargement ===

function LoadingScreen() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      background: 'var(--bg-primary)',
      color: 'var(--text-secondary)',
      fontFamily: 'system-ui, sans-serif',
    }}>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
      }}>
        <div style={{
          fontSize: 24,
          fontWeight: 700,
          letterSpacing: '0.1em',
          color: 'var(--text-primary)',
        }}>
          TRAME
        </div>
        <div style={{
          width: 32,
          height: 32,
          border: '3px solid var(--border-subtle)',
          borderTopColor: 'var(--accent-primary)',
          borderRadius: '50%',
          animation: 'spin 800ms linear infinite',
        }} />
      </div>
    </div>
  )
}

// === Ecran de selection de vault ===

function VaultSelector({ onVaultSelected, externalError }: {
  onVaultSelected: (path: string) => void
  externalError?: string | null
}) {
  const [error, setError] = useState<string | null>(null)
  const displayError = externalError || error

  const handleOpenExisting = useCallback(async () => {
    setError(null)
    try {
      const path = await selectVaultFolder()
      if (path) {
        onVaultSelected(path)
      }
    } catch (err) {
      setError('Impossible de selectionner le dossier.')
      console.error(err)
    }
  }, [onVaultSelected])

  const handleCreateNew = useCallback(async () => {
    setError(null)
    try {
      const path = await selectVaultFolder()
      if (path) {
        onVaultSelected(path)
      }
    } catch (err) {
      setError('Impossible de creer le vault.')
      console.error(err)
    }
  }, [onVaultSelected])

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      background: 'var(--bg-primary)',
      fontFamily: 'system-ui, sans-serif',
    }}>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 32,
        maxWidth: 420,
        padding: '0 24px',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center' }}>
          <div style={{
            fontSize: 36,
            fontWeight: 800,
            letterSpacing: '0.15em',
            color: 'var(--text-primary)',
            marginBottom: 8,
          }}>
            TRAME
          </div>
          <div style={{
            fontSize: 14,
            color: 'var(--text-muted)',
            lineHeight: 1.5,
          }}>
            Choisissez un dossier pour votre vault.
            <br />
            Vos blocs seront stockes en fichiers Markdown.
          </div>
        </div>

        {/* Actions */}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          width: '100%',
        }}>
          <VaultButton
            icon={<FolderOpen size={20} />}
            label="Ouvrir un vault existant"
            description="Selectionner un dossier contenant deja des blocs"
            onClick={handleOpenExisting}
          />
          <VaultButton
            icon={<FolderPlus size={20} />}
            label="Creer un nouveau vault"
            description="Choisir un dossier vide pour commencer"
            onClick={handleCreateNew}
            accent
          />
        </div>

        {/* Erreur */}
        {displayError && (
          <div style={{
            padding: '10px 16px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(255, 80, 80, 0.1)',
            color: '#ff5050',
            fontSize: 13,
            textAlign: 'center',
          }}>
            {displayError}
          </div>
        )}

        {/* Info */}
        <div style={{
          fontSize: 11,
          color: 'var(--text-muted)',
          textAlign: 'center',
          lineHeight: 1.6,
        }}>
          Les donnees restent sur votre machine.
          <br />
          Aucun compte, aucun cloud.
        </div>
      </div>
    </div>
  )
}

function VaultButton({ icon, label, description, onClick, accent }: {
  icon: React.ReactNode
  label: string
  description: string
  onClick: () => void
  accent?: boolean
}) {
  const [hovered, setHovered] = useState(false)

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        width: '100%',
        padding: '16px 20px',
        borderRadius: 'var(--radius-md)',
        border: accent
          ? '1px solid var(--accent-primary)'
          : '1px solid var(--border-normal)',
        background: hovered
          ? accent ? 'rgba(99, 102, 241, 0.15)' : 'var(--bg-hover)'
          : accent ? 'rgba(99, 102, 241, 0.08)' : 'var(--bg-secondary)',
        color: 'var(--text-primary)',
        cursor: 'pointer',
        transition: 'all 150ms ease',
        textAlign: 'left',
      }}
    >
      <div style={{
        color: accent ? 'var(--accent-primary)' : 'var(--text-secondary)',
        display: 'flex',
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{label}</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
          {description}
        </div>
      </div>
    </button>
  )
}

// === App Shell (apres selection du vault) ===

function AppShell() {
  const isMobile = useIsMobile()

  return (
    <div className="app-shell" style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      overflow: 'hidden',
      background: 'var(--bg-primary)',
    }}>
      <Toolbar isMobile={isMobile} />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar isMobile={isMobile} />
        <MainArea />
      </div>
    </div>
  )
}

// === Toolbar ===

function Toolbar({ isMobile }: { isMobile: boolean }) {
  const theme = useUIStore(s => s.theme)
  const toggleTheme = useUIStore(s => s.toggleTheme)
  const toggleSidebar = useUIStore(s => s.toggleSidebar)
  const sidebarOpen = useUIStore(s => s.sidebarOpen)
  const canGoBack = useUIStore(s => s.navIndex > 0)
  const canGoForward = useUIStore(s => s.navIndex < s.navHistory.length - 1)
  const navigateBack = useUIStore(s => s.navigateBack)
  const navigateForward = useUIStore(s => s.navigateForward)

  // Afficher le chemin du vault
  const vaultPath = getVaultPath()
  const vaultName = vaultPath ? vaultPath.split(/[/\\]/).pop() : null

  return (
    <div style={{
      height: 'var(--toolbar-height)',
      minHeight: 48,
      display: 'flex',
      alignItems: 'center',
      padding: '0 12px',
      gap: 4,
      background: 'var(--bg-secondary)',
      borderBottom: '1px solid var(--border-subtle)',
      zIndex: 100,
    }}>
      {/* Menu sidebar */}
      <ToolbarButton onClick={toggleSidebar} title={sidebarOpen ? 'Fermer sidebar' : 'Ouvrir sidebar'}>
        {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
      </ToolbarButton>

      {/* Navigation */}
      {!isMobile && (
        <>
          <ToolbarButton onClick={navigateBack} disabled={!canGoBack} title="Retour (Alt+gauche)">
            <ChevronLeft size={18} />
          </ToolbarButton>
          <ToolbarButton onClick={navigateForward} disabled={!canGoForward} title="Avancer (Alt+droite)">
            <ChevronRight size={18} />
          </ToolbarButton>
        </>
      )}

      {/* Titre + vault */}
      <div style={{
        flex: 1,
        textAlign: 'center',
        fontSize: 13,
        fontWeight: 600,
        color: 'var(--text-secondary)',
        letterSpacing: '0.05em',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
      }}>
        <span>TRAME</span>
        {vaultName && (
          <span style={{
            fontSize: 11,
            fontWeight: 400,
            color: 'var(--text-muted)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-tertiary)',
          }}>
            {vaultName}
          </span>
        )}
      </div>

      {/* Bouton + (creation rapide) */}
      <CreateMenu />

      {/* Theme toggle */}
      <ToolbarButton onClick={toggleTheme} title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}>
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </ToolbarButton>
    </div>
  )
}

// === Bouton toolbar reutilisable ===

function ToolbarButton({ onClick, disabled, title, children }: {
  onClick?: () => void
  disabled?: boolean
  title?: string
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 36,
        height: 36,
        minHeight: 36,
        borderRadius: 'var(--radius-sm)',
        color: disabled ? 'var(--text-muted)' : 'var(--text-secondary)',
        cursor: disabled ? 'default' : 'pointer',
        transition: 'background var(--transition-fast), color var(--transition-fast)',
        background: 'transparent',
      }}
      onMouseEnter={e => {
        if (!disabled) (e.currentTarget.style.background = 'var(--bg-hover)')
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = 'transparent'
      }}
    >
      {children}
    </button>
  )
}

// === Menu de creation rapide ===

function CreateMenu() {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const createBlock = useGraphStore(s => s.createBlock)
  const openBlock = useUIStore(s => s.openBlock)

  // Fermer au clic exterieur
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const handleCreate = useCallback((defaultProperties: Record<string, unknown>) => {
    const id = createBlock(defaultProperties as Record<string, string | number | boolean | null | string[]>)
    openBlock(id)
    setOpen(false)
  }, [createBlock, openBlock])

  const TEMPLATE_ICONS: Record<string, React.ReactNode> = {
    'tpl-note': <FileText size={16} />,
    'tpl-task': <CheckSquare size={16} />,
    'tpl-flux': <Zap size={16} />,
    'tpl-tag': <Tag size={16} />,
    'tpl-canvas': <Map size={16} />,
    'tpl-blank': <Square size={16} />,
  }

  return (
    <div ref={menuRef} style={{ position: 'relative' }}>
      <ToolbarButton onClick={() => setOpen(!open)} title="Nouveau bloc">
        <Plus size={18} />
      </ToolbarButton>

      {open && (
        <div style={{
          position: 'absolute',
          top: '100%',
          right: 0,
          marginTop: 4,
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-normal)',
          borderRadius: 'var(--radius-md)',
          padding: 4,
          minWidth: 200,
          zIndex: 1000,
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          animation: 'slideDown 120ms ease',
        }}>
          {QUICK_TEMPLATES.map(tpl => (
            <button
              key={tpl.id}
              onClick={() => handleCreate(tpl.defaultProperties)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                width: '100%',
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
                transition: 'background var(--transition-fast)',
                minHeight: 40,
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              <span style={{ color: tpl.color, display: 'flex' }}>
                {TEMPLATE_ICONS[tpl.id] ?? <Square size={16} />}
              </span>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{tpl.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{tpl.description}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// === Sidebar ===

function Sidebar({ isMobile }: { isMobile: boolean }) {
  const sidebarOpen = useUIStore(s => s.sidebarOpen)
  const searchQuery = useUIStore(s => s.searchQuery)
  const setSearchQuery = useUIStore(s => s.setSearchQuery)
  const blocks = useGraphStore(s => s.blocks)
  const activeBlockId = useUIStore(s => s.activeBlockId)
  const openBlock = useUIStore(s => s.openBlock)

  // Filtrer et trier les blocs
  const sortedBlocks = Object.values(blocks)
    .filter(b => !isArchived(b))
    .filter(b => {
      if (!searchQuery) return true
      const q = searchQuery.toLowerCase()
      const title = getTitle(b).toLowerCase()
      const type = getType(b).toLowerCase()
      return title.includes(q) || type.includes(q)
    })
    .sort((a, b) => {
      // Pinned en premier
      const ap = isPinned(a) ? 1 : 0
      const bp = isPinned(b) ? 1 : 0
      if (ap !== bp) return bp - ap
      // Puis par date de mise a jour
      return b.updatedAt.localeCompare(a.updatedAt)
    })

  if (!sidebarOpen) return null

  const sidebarStyle: React.CSSProperties = isMobile
    ? {
        position: 'fixed',
        top: 48,
        left: 0,
        width: 'min(calc(100vw - 56px), 300px)',
        height: 'calc(100vh - 48px)',
        background: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-subtle)',
        zIndex: 200,
        display: 'flex',
        flexDirection: 'column',
        animation: 'fadeIn 120ms ease',
      }
    : {
        width: 'var(--sidebar-width)',
        minWidth: 200,
        height: '100%',
        background: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }

  return (
    <div style={sidebarStyle}>
      {/* Recherche */}
      <div style={{ padding: '8px 12px' }}>
        <input
          type="text"
          placeholder="Rechercher..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 12px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-normal)',
            background: 'var(--bg-tertiary)',
            color: 'var(--text-primary)',
            fontSize: 13,
          }}
        />
      </div>

      {/* Liste des blocs */}
      <div style={{ flex: 1, overflow: 'auto', padding: '0 8px 8px' }}>
        {sortedBlocks.length === 0 && (
          <div style={{
            padding: '32px 16px',
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: 13,
          }}>
            {searchQuery ? 'Aucun resultat' : 'Aucun bloc. Cliquez + pour creer.'}
          </div>
        )}

        {sortedBlocks.map(block => (
          <SidebarItem
            key={block.id}
            block={block}
            isActive={block.id === activeBlockId}
            onClick={() => openBlock(block.id)}
          />
        ))}
      </div>

      {/* Compteur */}
      <div style={{
        padding: '8px 16px',
        borderTop: '1px solid var(--border-subtle)',
        fontSize: 11,
        color: 'var(--text-muted)',
      }}>
        {Object.keys(blocks).length} blocs
      </div>
    </div>
  )
}

function SidebarItem({ block, isActive, onClick }: {
  block: Block
  isActive: boolean
  onClick: () => void
}) {
  const color = getBlockColor(block)
  const type = getType(block)
  const title = getTitle(block)

  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        width: '100%',
        padding: '8px 12px',
        borderRadius: 'var(--radius-sm)',
        background: isActive ? 'var(--bg-active)' : 'transparent',
        color: 'var(--text-primary)',
        textAlign: 'left',
        transition: 'background var(--transition-fast)',
        minHeight: 40,
      }}
      onMouseEnter={e => {
        if (!isActive) e.currentTarget.style.background = 'var(--bg-hover)'
      }}
      onMouseLeave={e => {
        if (!isActive) e.currentTarget.style.background = 'transparent'
      }}
    >
      {/* Indicateur de type */}
      <div style={{
        width: 4,
        height: 20,
        borderRadius: 2,
        background: color,
        flexShrink: 0,
      }} />

      <div style={{ flex: 1, overflow: 'hidden' }}>
        <div style={{
          fontSize: 13,
          fontWeight: isActive ? 600 : 400,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
          {title || 'Sans titre'}
        </div>
        <div style={{
          fontSize: 11,
          color: 'var(--text-muted)',
          textTransform: 'capitalize',
        }}>
          {type}
        </div>
      </div>

      {isPinned(block) && (
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>pin</span>
      )}
    </button>
  )
}

// === Zone principale (placeholder pour PanelRenderer) ===

function MainArea() {
  const activeBlockId = useUIStore(s => s.activeBlockId)
  const blocks = useGraphStore(s => s.blocks)
  const activeBlock = activeBlockId ? blocks[activeBlockId] : null

  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      background: 'var(--bg-primary)',
    }}>
      {activeBlock ? (
        <BlockPreview block={activeBlock} />
      ) : (
        <EmptyState />
      )}
    </div>
  )
}

function BlockPreview({ block }: { block: Block }) {
  const title = getTitle(block)
  const type = getType(block)
  const color = getBlockColor(block)
  const content = (block.properties[P.CONTENT] as string) ?? ''
  const arrows = useGraphStore(s => s.getArrowsFor(block.id))

  return (
    <div style={{
      flex: 1,
      overflow: 'auto',
      padding: '32px',
      maxWidth: 720,
      margin: '0 auto',
      width: '100%',
    }}>
      {/* Badge type */}
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 10px',
        borderRadius: 'var(--radius-sm)',
        background: `${color}20`,
        color: color,
        fontSize: 11,
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        marginBottom: 12,
      }}>
        {type}
      </div>

      {/* Titre */}
      <h1 style={{
        fontSize: '1.8em',
        fontWeight: 700,
        marginBottom: 8,
        color: 'var(--text-primary)',
        lineHeight: 1.2,
      }}>
        {title || 'Sans titre'}
      </h1>

      {/* Metadata */}
      <div style={{
        fontSize: 12,
        color: 'var(--text-muted)',
        marginBottom: 24,
      }}>
        Cree le {new Date(block.createdAt).toLocaleDateString('fr-FR')}
        {' · '}
        {arrows.length} connexion{arrows.length !== 1 ? 's' : ''}
      </div>

      {/* Contenu */}
      {content && (
        <div style={{
          padding: '16px 0',
          borderTop: '1px solid var(--border-subtle)',
          color: 'var(--text-primary)',
          whiteSpace: 'pre-wrap',
          lineHeight: 1.7,
          fontFamily: 'monospace',
          fontSize: 13,
        }}>
          {content}
        </div>
      )}

      {/* Proprietes */}
      <div style={{
        marginTop: 24,
        borderTop: '1px solid var(--border-subtle)',
        paddingTop: 16,
      }}>
        <div style={{
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          marginBottom: 8,
        }}>
          Proprietes
        </div>
        {Object.entries(block.properties)
          .filter(([k]) => k !== P.TITLE && k !== P.CONTENT)
          .map(([key, value]) => (
            <div key={key} style={{
              display: 'flex',
              gap: 12,
              padding: '4px 0',
              fontSize: 12,
            }}>
              <span style={{ color: 'var(--text-muted)', minWidth: 100 }}>{key}</span>
              <span style={{ color: 'var(--text-secondary)' }}>
                {typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')}
              </span>
            </div>
          ))
        }
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      color: 'var(--text-muted)',
    }}>
      <div style={{
        width: 48,
        height: 48,
        borderRadius: 'var(--radius-md)',
        border: '2px dashed var(--border-normal)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: 0.5,
      }}>
        <Square size={24} />
      </div>
      <div style={{ fontSize: 16, fontWeight: 500 }}>Aucun bloc selectionne</div>
      <div style={{ fontSize: 13 }}>
        Cliquez sur <strong>+</strong> pour creer un bloc, ou selectionnez-en un dans la sidebar.
      </div>
    </div>
  )
}
