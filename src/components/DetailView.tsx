import { useEffect, useState } from 'react'
import { ImageItem } from '../types'
import { FaChevronLeft, FaChevronRight, FaTimes, FaPlus, FaFolderMinus, FaEdit, FaFolderOpen, FaFolder } from 'react-icons/fa'
import { TagSelector } from './TagSelector'

interface DetailViewProps {
    image: ImageItem
    onClose: () => void
    onNext: () => void
    onPrev: () => void
    // Pass store actions directly or useStore inside? 
    // Using props for pure component style usually better, but straightforward to use store here.
    // Let's pass actions for decoupling if possible, or just useStore.
    // Given the props list in plan, let's useStore inside for Tag actions to check them easily.
}

import { useImageStore } from '../store/useImageStore'
import { api } from '../api'

export function DetailView({ image, onClose, onNext, onPrev }: DetailViewProps) {
    // Extract extension logic
    const getExtension = (path: string) => {
        const parts = path.split('.')
        return parts.length > 1 ? '.' + parts.pop() : ''
    }
    const extension = getExtension(image.filePath)

    const { addTagToImages, removeTagFromImages, removeFromGroup, renameImage } = useImageStore()
    // State
    const [isTagSelectOpen, setIsTagSelectOpen] = useState(false)
    const [isEditingName, setIsEditingName] = useState(false)

    // editName should NOT contain extension for editing comfort
    // But we need to handle existing names that might or might not have it (?)
    // Actually, image.displayName usually has it. 
    // Let's strip it on init if it matches the file extension.
    const [editName, setEditName] = useState(() => {
        if (image.displayName.endsWith(extension)) {
            return image.displayName.slice(0, -extension.length)
        }
        return image.displayName
    })

    // Sync Edit Name if image changes
    useEffect(() => {
        if (image.displayName.endsWith(extension)) {
            setEditName(image.displayName.slice(0, -extension.length))
        } else {
            setEditName(image.displayName)
        }
    }, [image.displayName, extension])

    // Keyboard Navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (isEditingName) {
                if (e.key === 'Enter') handleSaveName()
                if (e.key === 'Escape') setIsEditingName(false)
                return // Block nav if editing
            }
            if (e.key === 'ArrowRight') onNext()
            if (e.key === 'ArrowLeft') onPrev()
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [onNext, onPrev, onClose, isEditingName, editName])

    const handleSaveName = () => {
        const trimmed = editName.trim()
        if (trimmed) {
            // Append extension back
            const fullName = trimmed + extension
            if (fullName !== image.displayName) {
                renameImage(image.id, fullName)
            }
        }
        setIsEditingName(false)
    }

    const handleAddTag = (tagName: string) => {
        addTagToImages(tagName, [image.id])
        setIsTagSelectOpen(false)
    }

    return (
        <div className="detail-overlay" onClick={onClose}>
            <div className="detail-content" onClick={e => e.stopPropagation()}>
                <button className="close-btn" onClick={onClose}>
                    <FaTimes size={24} />
                </button>

                <div className="nav-area left" onClick={onPrev}>
                    <button className="nav-btn"><FaChevronLeft /></button>
                </div>

                <div className="image-stage">
                    <img src={`file://${image.filePath}`} alt={image.displayName} />
                </div>

                <div className="nav-area right" onClick={onNext}>
                    <button className="nav-btn"><FaChevronRight /></button>
                </div>

                <div className="detail-footer glass-panel">
                    <div className="footer-info">
                        {isEditingName ? (
                            <div className="edit-name-row" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                                    <input
                                        autoFocus
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                        onBlur={handleSaveName}
                                        style={{
                                            fontSize: '18px',
                                            fontWeight: 'bold',
                                            padding: '4px',
                                            background: 'rgba(255,255,255,0.1)',
                                            border: '1px solid rgba(255,255,255,0.2)',
                                            borderRadius: '4px 0 0 4px',
                                            color: '#fff',
                                            width: '100%',
                                            borderRight: 'none'
                                        }}
                                    />
                                    <span style={{
                                        fontSize: '18px',
                                        fontWeight: 'bold',
                                        padding: '4px 8px',
                                        background: 'rgba(255,255,255,0.05)',
                                        border: '1px solid rgba(255,255,255,0.2)',
                                        borderLeft: 'none',
                                        borderRadius: '0 4px 4px 0',
                                        color: 'var(--text-muted)'
                                    }}>
                                        {extension}
                                    </span>
                                </div>
                                <button className="btn-icon" onClick={handleSaveName}><FaTimes /></button>
                            </div>
                        ) : (
                            <h3 onClick={() => setIsEditingName(true)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {editName}
                                <span style={{ opacity: 0.5, fontSize: '0.8em', fontWeight: 'normal' }}>{extension}</span>
                                <FaEdit style={{ opacity: 0.5, fontSize: '14px' }} />
                            </h3>
                        )}
                        <span className="file-path">{image.filePath}</span>

                        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                            <button
                                className="btn-icon tiny"
                                onClick={() => api.showInFolder(image.filePath)}
                                title="Show in Folder"
                                style={{
                                    opacity: 0.7,
                                    color: 'var(--text-secondary)',
                                    display: 'flex', alignItems: 'center', gap: '6px',
                                    fontSize: '12px',
                                    background: 'transparent', border: 'none', cursor: 'pointer'
                                }}
                            >
                                <FaFolderOpen /> Open Folder
                            </button>

                            {image.groupId && (
                                <button
                                    style={{
                                        background: 'rgba(239, 68, 68, 0.2)',
                                        color: '#ef4444',
                                        border: 'none',
                                        borderRadius: '4px',
                                        padding: '4px 8px',
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        width: 'fit-content'
                                    }}
                                    onClick={() => {
                                        if (confirm("Remove this image from the group?")) {
                                            removeFromGroup(image.groupId!, image.id)
                                            // Close detail view as context might be invalid now (if viewing group)
                                            onClose()
                                        }
                                    }}
                                >
                                    <FaFolderMinus /> Remove from Group
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="footer-tags">
                        {/* Folder Tag */}
                        {(() => {
                            const parts = image.filePath.split(/[/\\]/)
                            const folderName = parts.length > 1 ? parts[parts.length - 2] : null
                            if (!folderName) return null
                            return (
                                <span className="detail-tag" style={{ background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8', border: '1px solid rgba(99, 102, 241, 0.3)' }}>
                                    <FaFolder className="tag-icon" /> {folderName}
                                </span>
                            )
                        })()}

                        {image.tags.map(tag => (
                            <span key={tag} className="detail-tag">
                                <span className="tag-dot" style={{ backgroundColor: '#94a3b8' }} />
                                {tag}
                                <button
                                    className="remove-tag"
                                    onClick={() => removeTagFromImages(tag, [image.id])}
                                >
                                    <FaTimes />
                                </button>
                            </span>
                        ))}

                        <div className="add-tag-wrapper">
                            <button
                                className="add-tag-btn"
                                onClick={() => setIsTagSelectOpen(!isTagSelectOpen)}
                            >
                                <FaPlus /> Add Tag
                            </button>

                            {isTagSelectOpen && (
                                <div className="popover-tag-select">
                                    <TagSelector onSelect={handleAddTag} />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
