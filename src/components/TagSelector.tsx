import { useState } from 'react'
import { useImageStore } from '../store/useImageStore'

interface TagSelectorProps {
    onSelect: (tagName: string) => void
}

export function TagSelector({ onSelect }: TagSelectorProps) {
    const { tags } = useImageStore()
    const [search, setSearch] = useState('')

    // Flatten all tags for search
    const allTags = tags.flatMap(cat => cat.tags.map(t => ({ name: t, color: cat.color, category: cat.name })))

    const filteredTags = allTags.filter(t => t.name.toLowerCase().includes(search.toLowerCase()))

    return (
        <div className="tag-selector">
            <input
                className="input-field"
                placeholder="Search or Create Tag..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                autoFocus
                onKeyDown={e => {
                    if (e.key === 'Enter' && search) {
                        onSelect(search)
                        setSearch('')
                    }
                }}
            />
            <div className="tag-suggestions">
                {filteredTags.map(tag => (
                    <div
                        key={tag.name}
                        className="suggestion-item"
                        onClick={() => onSelect(tag.name)}
                    >
                        <span className="tag-dot" style={{ backgroundColor: tag.color }}></span>
                        <span className="tag-name">{tag.name}</span>
                        <span className="tag-cat-hint">{tag.category}</span>
                    </div>
                ))}
                {search && !filteredTags.find(t => t.name.toLowerCase() === search.toLowerCase()) && (
                    <div className="suggestion-item create-new" onClick={() => onSelect(search)}>
                        + Create "{search}"
                    </div>
                )}
            </div>
        </div>
    )
}
