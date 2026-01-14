import { useMemo, useState, useEffect } from 'react'
import { useImageStore } from '../store/useImageStore'
import clsx from 'clsx'
import { Modal } from './Modal'
import { TagSelector } from './TagSelector'
import { DetailView } from './DetailView'
import { FaTimes, FaLayerGroup, FaFolder } from 'react-icons/fa'
import { ImageItem, ImageGroup } from '../types'

type VisualItem =
    | { type: 'image', data: ImageItem }
    | { type: 'group', data: ImageGroup, items: ImageItem[] }

export default function ImageGrid() {
    const { images, groups, createGroup, filterTags, filterFolders, addTagToImages, removeTagFromImages, createTag, ungroup, setDraggingIds, searchQuery } = useImageStore()

    // Selection State
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [isTagModalOpen, setIsTagModalOpen] = useState(false)

    // Detail View State
    const [detailState, setDetailState] = useState<{ items: ImageItem[], index: number } | null>(null)

    // Rubber Band State
    const [selectionBox, setSelectionBox] = useState<{ x: number, y: number, w: number, h: number } | null>(null)
    const [dragState, setDragState] = useState<{ startX: number, startY: number } | null>(null)


    const filteredImages = useMemo(() => {
        let result = images

        if (filterFolders.size > 0) {
            result = result.filter(img => {
                // Exact directory match (non-recursive)
                // Get directory of image
                const lastSlashIndex = Math.max(img.filePath.lastIndexOf('/'), img.filePath.lastIndexOf('\\'))
                const imgDir = img.filePath.substring(0, lastSlashIndex)
                return filterFolders.has(imgDir)
            })
        }

        if (filterTags.size > 0) {
            result = result.filter(img =>
                Array.from(filterTags).every(tag => img.tags.includes(tag))
            )
        }

        if (searchQuery.trim()) {
            const lowerQuery = searchQuery.toLowerCase()
            result = result.filter(img =>
                img.displayName.toLowerCase().includes(lowerQuery)
            )
        }

        // Basic sort by date desc
        return result.sort((a, b) => b.createdAt - a.createdAt)
    }, [images, filterTags, filterFolders, searchQuery])

    const visualItems = useMemo<VisualItem[]>(() => {
        const result: VisualItem[] = []
        const processedGroupIds = new Set<string>()

        filteredImages.forEach(img => {
            if (img.groupId) {
                if (processedGroupIds.has(img.groupId)) return

                const group = groups.find(g => g.id === img.groupId)
                if (group) {
                    // Find all images for this group from main store to be safe for visualization
                    const groupImages = images.filter(i => i.groupId === group.id)

                    // Sort group items by internal order if it exists, or date
                    const orderedGroupImages = group.itemIds
                        .map(id => groupImages.find(i => i.id === id))
                        .filter((i): i is ImageItem => !!i)

                    result.push({ type: 'group', data: group, items: orderedGroupImages })
                    processedGroupIds.add(group.id)
                } else {
                    // Orphaned groupId? Treat as image
                    result.push({ type: 'image', data: img })
                }
            } else {
                result.push({ type: 'image', data: img })
            }
        })

        return result
    }, [filteredImages, groups, images])


    const flattenedVisualIds = useMemo(() => {
        return visualItems.map(v => v.data.id)
    }, [visualItems])

    // Ctrl + A Support - Selects Visual Items (Groups or Images)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Ignore if input/search/textarea
            const target = e.target as HTMLElement
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
                e.preventDefault()
                setSelectedIds(new Set(flattenedVisualIds))
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [flattenedVisualIds])


    const toggleSelect = (id: string, multi: boolean) => {
        const newSet = new Set(multi ? selectedIds : [])
        if (newSet.has(id)) newSet.delete(id)
        else newSet.add(id)
        setSelectedIds(newSet)
    }

    const handleCreateGroup = () => {
        const allImageIds: string[] = []

        selectedIds.forEach(id => {
            const visual = visualItems.find(v => v.data.id === id)
            if (visual) {
                if (visual.type === 'image') allImageIds.push(visual.data.id)
                else if (visual.type === 'group') allImageIds.push(...visual.items.map(i => i.id))
            }
        })

        if (allImageIds.length < 2) return
        createGroup(allImageIds, "New Group")
        setSelectedIds(new Set())
    }

    const handleAssignTag = (tagName: string) => {
        if (selectedIds.size === 0) return
        createTag(tagName)

        const targetImageIds: string[] = []
        selectedIds.forEach(id => {
            const visual = visualItems.find(v => v.data.id === id)
            if (visual) {
                if (visual.type === 'image') targetImageIds.push(visual.data.id)
                else if (visual.type === 'group') targetImageIds.push(...visual.items.map(i => i.id))
            }
        })

        addTagToImages(tagName, targetImageIds)
        setSelectedIds(new Set())
        setIsTagModalOpen(false)
    }

    // Detail View Navigation
    const handleNext = () => {
        if (detailState && detailState.index < detailState.items.length - 1) {
            setDetailState({ ...detailState, index: detailState.index + 1 })
        }
    }

    const handlePrev = () => {
        if (detailState && detailState.index > 0) {
            setDetailState({ ...detailState, index: detailState.index - 1 })
        }
    }

    const handleDoubleClick = (visual: VisualItem) => {
        if (visual.type === 'group') {
            // Open Group Context: Show only images in this group
            setDetailState({
                items: visual.items,
                index: 0
            })
        } else {
            // Open Grid Context: Show all images in current filter
            // Context is filteredImages (simple list).
            const index = filteredImages.findIndex(i => i.id === visual.data.id)
            setDetailState({
                items: filteredImages,
                index: index !== -1 ? index : 0
            })
        }
    }

    const handleDragStart = (e: React.DragEvent, id: string) => {
        let targetIds: string[] = []
        if (selectedIds.has(id)) {
            // Multi selection
            selectedIds.forEach(selId => {
                const visual = visualItems.find(v => v.data.id === selId)
                if (visual) {
                    if (visual.type === 'image') targetIds.push(visual.data.id)
                    else targetIds.push(...visual.items.map(i => i.id))
                }
            })
        } else {
            // Single item drag
            const visual = visualItems.find(v => v.data.id === id)
            if (visual) {
                if (visual.type === 'image') targetIds.push(visual.data.id)
                else targetIds.push(...visual.items.map(i => i.id))
            }
        }
        // Internal Drag Data (Side-channel via Store)
        // We set this so Sidebar can read ALL selected IDs, even though native drag is single file.
        setDraggingIds(targetIds)

        // Native Drag Support (Drag to Desktop/Chrome)
        // We use Electron's native startDrag via IPC.
        // user Request: Only 1 image for external drag, but all for internal (handled by store).
        const visual = visualItems.find(v => v.data.id === id)
        if (visual) {
            let primaryItem: ImageItem | undefined
            if (visual.type === 'image') primaryItem = visual.data
            else if (visual.items.length > 0) primaryItem = visual.items[0]

            if (primaryItem) {
                e.preventDefault()

                window.ipcRenderer.send('ondragstart', {
                    filePath: primaryItem.filePath,
                    iconPath: primaryItem.filePath
                })
                return
            }
        }
    }

    const onDragEnd = () => {
        setDraggingIds([])
    }

    const onMouseDown = (e: React.MouseEvent) => {
        const itemTarget = (e.target as HTMLElement).closest('.grid-item') as HTMLElement
        if (itemTarget) {
            const id = itemTarget.dataset.id
            if (id && selectedIds.has(id)) return
        }
        if (e.button !== 0) return

        const container = e.currentTarget as HTMLDivElement
        const rect = container.getBoundingClientRect()
        const startX = e.clientX - rect.left
        const startY = e.clientY - rect.top + container.scrollTop

        setDragState({ startX, startY })
        setSelectionBox({ x: startX, y: startY, w: 0, h: 0 })

        if (!e.ctrlKey && !e.shiftKey) setSelectedIds(new Set())
    }

    const onMouseMove = (e: React.MouseEvent) => {
        if (!dragState) return
        const container = e.currentTarget as HTMLDivElement
        const rect = container.getBoundingClientRect()
        const currentX = e.clientX - rect.left
        const currentY = e.clientY - rect.top + container.scrollTop
        const newX = Math.min(dragState.startX, currentX)
        const newY = Math.min(dragState.startY, currentY)
        const newW = Math.abs(currentX - dragState.startX)
        const newH = Math.abs(currentY - dragState.startY)
        setSelectionBox({ x: newX, y: newY, w: newW, h: newH })
    }

    const onMouseUp = (e: React.MouseEvent) => {
        if (!dragState || !selectionBox) {
            setDragState(null)
            return
        }
        const container = e.currentTarget as HTMLDivElement
        const items = container.querySelectorAll('.grid-item')
        const newSelected = new Set(selectedIds)

        items.forEach((constEl) => {
            const el = constEl as HTMLElement
            const id = el.dataset.id
            if (!id) return
            const itemLeft = el.offsetLeft
            const itemTop = el.offsetTop
            const itemW = el.offsetWidth
            const itemH = el.offsetHeight

            const isIntersecting = (
                selectionBox.x < itemLeft + itemW &&
                selectionBox.x + selectionBox.w > itemLeft &&
                selectionBox.y < itemTop + itemH &&
                selectionBox.y + selectionBox.h > itemTop
            )
            if (isIntersecting) newSelected.add(id)
        })

        setSelectedIds(newSelected)
        setDragState(null)
        setSelectionBox(null)
    }

    return (
        <>
            <div
                className="image-grid-container"
                onMouseDown={onMouseDown}
                onMouseMove={onMouseMove}
                onMouseUp={onMouseUp}
                onMouseLeave={onMouseUp}
                style={{ position: 'relative', minHeight: '100%' }}
            >
                {selectionBox && (
                    <div
                        style={{
                            position: 'absolute',
                            left: selectionBox.x,
                            top: selectionBox.y,
                            width: selectionBox.w,
                            height: selectionBox.h,
                            border: '1px solid rgba(59, 130, 246, 0.8)',
                            backgroundColor: 'rgba(59, 130, 246, 0.2)',
                            pointerEvents: 'none',
                            zIndex: 100
                        }}
                    />
                )}

                {selectedIds.size > 0 && (
                    <div
                        className="floating-action glass-panel"
                        onMouseDown={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => e.stopPropagation()}
                    >
                        <button onClick={() => setIsTagModalOpen(true)} className="btn-primary">
                            + Tag ({selectedIds.size})
                        </button>

                        {/* Group / Ungroup Logic */}
                        {(() => {
                            // Check selection for Groups and Images
                            const selectedVisuals = visualItems.filter(v => selectedIds.has(v.data.id))
                            const hasGroup = selectedVisuals.some(v => v.type === 'group')

                            // Can Group? (Needs at least 2 items, effectively)
                            // Actually pure images selection -> Group
                            // We don't support merging groups yet.
                            const canGroup = !hasGroup && selectedIds.size > 1

                            return (
                                <>
                                    {canGroup && (
                                        <button onClick={handleCreateGroup} className="btn-primary" style={{ marginTop: '8px' }}>
                                            Group
                                        </button>
                                    )}
                                    {hasGroup && (
                                        <button
                                            onClick={() => {
                                                selectedVisuals
                                                    .filter(v => v.type === 'group')
                                                    .forEach(v => ungroup(v.data.id))
                                                setSelectedIds(new Set())
                                            }}
                                            className="btn-primary"
                                            style={{ marginTop: '8px', background: '#475569' }}
                                        >
                                            Ungroup
                                        </button>
                                    )}
                                </>
                            )
                        })()}
                    </div>
                )}

                <div className="grid-layout">
                    {visualItems.map((visual: VisualItem) => {
                        const isSelected = selectedIds.has(visual.data.id)

                        if (visual.type === 'image') {
                            const item = visual.data
                            return (
                                <div
                                    key={item.id}
                                    data-id={item.id}
                                    className={clsx("grid-item", isSelected && "selected")}
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        toggleSelect(item.id, e.ctrlKey || e.shiftKey)
                                    }}
                                    onDoubleClick={() => handleDoubleClick(visual)}
                                    draggable={isSelected}
                                    onDragStart={(e) => handleDragStart(e, item.id)}
                                    onDragEnd={onDragEnd}
                                >
                                    <div className="img-wrapper">
                                        <img
                                            src={`file://${item.filePath}`}
                                            alt={item.displayName}
                                            loading="lazy"
                                            draggable={false}
                                            onDragStart={(e) => e.preventDefault()}
                                        />
                                    </div>
                                    <div className="img-info">
                                        <span className="img-name">{item.displayName}</span>
                                        <div className="img-tags-preview">
                                            {/* Folder Tag */}
                                            {(() => {
                                                const parts = item.filePath.split(/[/\\]/)
                                                const folderName = parts.length > 1 ? parts[parts.length - 2] : null
                                                if (!folderName) return null
                                                return (
                                                    <span className="tiny-tag" style={{ background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8', border: '1px solid rgba(99, 102, 241, 0.3)' }}>
                                                        <FaFolder style={{ fontSize: '8px', marginRight: '2px' }} /> {folderName}
                                                    </span>
                                                )
                                            })()}

                                            {item.tags.map((t: string) => (
                                                <span key={t} className="tiny-tag">
                                                    {t}
                                                    <span
                                                        className="tag-remove-btn"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            removeTagFromImages(t, [item.id])
                                                        }}
                                                    >
                                                        <FaTimes size={8} />
                                                    </span>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )
                        } else {
                            // Render Group Stack
                            const group = visual.data
                            const items = visual.items
                            const cover = items[0]
                            const stackCount = items.length

                            return (
                                <div
                                    key={group.id}
                                    data-id={group.id}
                                    className={clsx("grid-item group-stack", isSelected && "selected")}
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        toggleSelect(group.id, e.ctrlKey || e.shiftKey)
                                    }}
                                    onDoubleClick={() => handleDoubleClick(visual)}
                                    draggable={isSelected}
                                    onDragStart={(e) => handleDragStart(e, group.id)}
                                    onDragEnd={onDragEnd}
                                >
                                    <div className="stack-layers">
                                        {/* Layer 2 (Bottom) */}
                                        {stackCount > 2 && <div className="stack-layer layer-2" />}
                                        {/* Layer 1 (Middle) */}
                                        {stackCount > 1 && <div className="stack-layer layer-1" />}

                                        {/* Cover */}
                                        <div className="img-wrapper stack-cover">
                                            {cover ? (
                                                <img
                                                    src={`file://${cover.filePath}`}
                                                    alt={group.name}
                                                    loading="lazy"
                                                    draggable={false}
                                                />
                                            ) : (
                                                <div className="empty-group">Empty</div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="img-info group-info">
                                        <div className="group-header">
                                            <FaLayerGroup className="group-icon" />
                                            <span className="img-name">{group.name}</span>
                                        </div>
                                        <span className="group-count">{stackCount} items</span>
                                    </div>
                                </div>
                            )
                        }
                    })}
                </div>
            </div>

            <Modal
                isOpen={isTagModalOpen}
                onClose={() => setIsTagModalOpen(false)}
                title={`Add Tag`}
            >
                <TagSelector onSelect={handleAssignTag} />
            </Modal>

            {detailState && detailState.items[detailState.index] && (
                <DetailView
                    image={detailState.items[detailState.index]}
                    onClose={() => setDetailState(null)}
                    onNext={handleNext}
                    onPrev={handlePrev}
                />
            )}
        </>
    )
}
