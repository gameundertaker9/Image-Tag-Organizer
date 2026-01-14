import { useState, useMemo } from 'react'
import { useImageStore } from '../store/useImageStore'
import clsx from 'clsx'
import { FaFolder, FaTimes, FaChevronRight, FaChevronDown, FaTag } from 'react-icons/fa'

export default function Sidebar() {
  const {
    tags, createTag,
    filterTags, toggleFilterTag, deleteTag,
    filterFolders, toggleFilterFolder,
    addTagToImages, folders, removeFolder,
    images, draggingIds, setDraggingIds
  } = useImageStore()

  const [newTagName, setNewTagName] = useState('')

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault()
    if (newTagName.trim()) {
      createTag(newTagName.trim())
      setNewTagName('')
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop = (e: React.DragEvent, tagName: string) => {
    e.preventDefault()
    try {
      // 1. Try Internal Store State (Side-Channel)
      if (draggingIds.length > 0) {
        addTagToImages(tagName, draggingIds)
        setDraggingIds([]) // Clear after use
        return
      }

      // 2. Legacy/Internal data (Backup)
      const data = e.dataTransfer.getData('application/react-image-organizer-ids')
      if (data) {
        const ids = JSON.parse(data)
        if (Array.isArray(ids) && ids.length > 0) {
          addTagToImages(tagName, ids)
          return
        }
      }

      // 2. Handle Native File Drop (from startDrag or Explorer)
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        // Electron exposes .path on File object
        const filePaths = Array.from(e.dataTransfer.files).map(f => (f as any).path as string)

        if (filePaths.length > 0) {
          const targetIds = images
            .filter(img => filePaths.includes(img.filePath))
            .map(img => img.id)

          if (targetIds.length > 0) {
            addTagToImages(tagName, targetIds)
          }
        }
      }
    } catch (err) {
      console.error('Failed to parse drag data', err)
    }
  }

  // Tree Logic
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set())

  const toggleExpand = (path: string) => {
    const newSet = new Set(expandedPaths)
    if (newSet.has(path)) newSet.delete(path)
    else newSet.add(path)
    setExpandedPaths(newSet)
  }

  // Build Tree from Images and Roots
  interface FolderNode {
    path: string
    name: string
    isRoot: boolean
    children: Record<string, FolderNode>
  }

  const folderTree = useMemo(() => {
    const rootNodes: FolderNode[] = []

    // Initialize roots
    const rootMap = new Map<string, FolderNode>()
    folders.forEach(f => {
      const name = f.split(/[\\/]/).pop() || f
      const node: FolderNode = { path: f, name, isRoot: true, children: {} }
      rootNodes.push(node)
      rootMap.set(f, node)
    })

    // Populate children from images
    images.forEach(img => {
      const rootPath = folders.find(r => img.filePath.startsWith(r))
      if (!rootPath) return

      const rootNode = rootMap.get(rootPath)
      if (!rootNode) return

      const dirPath = img.filePath.substring(0, Math.max(img.filePath.lastIndexOf('/'), img.filePath.lastIndexOf('\\')))
      if (dirPath === rootPath) return

      const relPath = dirPath.substring(rootPath.length)
      const parts = relPath.split(/[\\/]/).filter(p => p)

      let currentNode = rootNode
      let currentPath = rootPath

      parts.forEach(part => {
        if (!currentNode.children[part]) {
          const sep = img.filePath.includes('\\') ? '\\' : '/'
          const childPath = currentPath + sep + part

          currentNode.children[part] = {
            path: childPath,
            name: part,
            isRoot: false,
            children: {}
          }
        }
        currentNode = currentNode.children[part]
        currentPath = currentNode.path
      })
    })

    return rootNodes
  }, [folders, images])

  const renderTree = (nodes: FolderNode[]) => {
    return nodes.map(node => {
      const hasChildren = Object.keys(node.children).length > 0
      const isExpanded = expandedPaths.has(node.path)
      const isSelected = filterFolders.has(node.path)

      return (
        <div key={node.path} className="tree-node">
          <div
            className={clsx("folder-item tree-row", isSelected && "active")}
            onClick={() => toggleFilterFolder(node.path)}
            style={{ paddingLeft: node.isRoot ? '8px' : '20px' }}
          >
            <div
              className="expand-icon"
              onClick={(e) => {
                e.stopPropagation()
                toggleExpand(node.path)
              }}
              style={{ opacity: hasChildren ? 1 : 0, cursor: hasChildren ? 'pointer' : 'default', marginRight: '4px', display: 'flex' }}
            >
              {isExpanded ? <FaChevronDown size={10} /> : <FaChevronRight size={10} />}
            </div>

            <div className="folder-info" title={node.path} style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <FaFolder className="icon" style={{ marginRight: '6px', color: isSelected ? '#fff' : 'var(--accent-color)' }} />
              <span className="folder-name">{node.name}</span>
            </div>

            {node.isRoot && (
              <button
                className="btn-icon danger tiny"
                onClick={(e) => {
                  e.stopPropagation()
                  if (confirm('Remove this folder from library?')) {
                    removeFolder(node.path)
                  }
                }}
              >
                <FaTimes />
              </button>
            )}
          </div>
          {hasChildren && isExpanded && (
            <div className="tree-children" style={{ paddingLeft: '16px' }}>
              {renderTree(Object.values(node.children))}
            </div>
          )}
        </div>
      )
    })
  }

  return (
    <aside className="sidebar glass-panel">
      <div className="sidebar-scroll-area">
        {folders.length > 0 && (
          <div className="sidebar-group">
            <h3>Library</h3>
            <div className="folder-tree">
              {renderTree(folderTree)}
            </div>
          </div>
        )}

        <div className="sidebar-group">
          <h3>Tags</h3>
          <div className="tag-list">
            {tags.flatMap(cat => cat.tags.map(t => ({ tag: t, color: cat.color }))).map(({ tag: t, color }) => (
              <div
                key={t}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', t)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                className={clsx("folder-item", filterTags.has(t) && "active")}
                onClick={() => toggleFilterTag(t)}
              >
                <div className="folder-info" title={t} style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <FaTag className="icon" style={{ marginRight: '6px', color: filterTags.has(t) ? '#fff' : (color || 'var(--accent-color)') }} />
                  <span className="folder-name">{t}</span>
                </div>
                <button
                  className="btn-icon danger tiny"
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteTag(t)
                  }}
                >
                  <FaTimes />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="sidebar-footer">
        <h3>Create Tag</h3>
        <form onSubmit={handleAddTag} className="create-tag-form">
          <input
            type="text"
            placeholder="New tag name..."
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
          />
          <button type="submit" className="btn-primary small">Add</button>
        </form>

        <div
          className="drop-zone"
          onDragOver={handleDragOver}
          onDrop={(e) => {
            const tagName = prompt("Enter tag name for dropped items:")
            if (tagName) handleDrop(e, tagName)
          }}
        >
          Drop files here to tag
        </div>
      </div>
    </aside>
  )
}
