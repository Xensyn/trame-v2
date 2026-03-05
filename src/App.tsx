// ============================================================
// TRAME v2 — App Shell
// Toolbar + Sidebar + Zone principale
// ============================================================

import { useEffect, useState, useCallback, useRef } from 'react'
import {
  Menu, X, Plus, Sun, Moon, ChevronLeft, ChevronRight,
  FileText, CheckSquare, Zap, Tag, Map, Square,
} from 'lucide-react'
import { useGraphStore } from '@/store/useGraphStore'
import { useUIStore } from '@/store/useUIStore'
import { useLayoutStore } from '@/store/useLayoutStore'
import { useIsMobile } from '@/hooks/useIsMobile'
import { P, getTitle, getType, isArchived, isPinned } from '@/types/block'
import { QUICK_TEMPLATES, getBlockColor } from '@/lib/blockHelpers'
import type { Block } from '@/types/block'

export default function App() {
  const isMobile = useIsMobile()

  // Charger les donnees au montage
  useEffect(() => {
    Promise.all([
      useGraphStore.getState().load(),
      useLayoutStore.getState().load(),
    ]).catch(err => console.error('[TRAME] Erreur chargement:', err))
  }, [])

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
          <ToolbarButton onClick={navigateBack} disabled={!canGoBack} title="Retour (Alt+←)">
            <ChevronLeft size={18} />
          </ToolbarButton>
          <ToolbarButton onClick={navigateForward} disabled={!canGoForward} title="Avancer (Alt+→)">
            <ChevronRight size={18} />
          </ToolbarButton>
        </>
      )}

      {/* Titre */}
      <div style={{
        flex: 1,
        textAlign: 'center',
        fontSize: 13,
        fontWeight: 600,
        color: 'var(--text-secondary)',
        letterSpacing: '0.05em',
      }}>
        TRAME v2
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
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>📌</span>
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
      <div style={{ fontSize: 48, opacity: 0.3 }}>🔲</div>
      <div style={{ fontSize: 16, fontWeight: 500 }}>Aucun bloc selectionne</div>
      <div style={{ fontSize: 13 }}>
        Cliquez sur <strong>+</strong> pour creer un bloc, ou selectionnez-en un dans la sidebar.
      </div>
    </div>
  )
}
