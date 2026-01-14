import { create } from 'zustand'
import { v4 as uuidv4 } from 'uuid'
import { api } from '../api'
import { ImageItem, ImageGroup, TagCategory } from '../types'

interface AppState {
    images: ImageItem[]
    groups: ImageGroup[]
    tags: TagCategory[]
    folders: string[]
    isLoading: boolean

    // Filtering
    filterTags: Set<string> // Set of Tag IDs to filter by
    filterFolders: Set<string> // Set of Folder paths to filter by
    searchQuery: string

    // Drag State
    draggingIds: string[]
    setDraggingIds: (ids: string[]) => void

    // Actions
    setSearchQuery: (query: string) => void
    renameImage: (id: string, newName: string) => void
    loadFromStore: () => Promise<void>
    openFolder: () => Promise<void>
    removeFolder: (path: string) => void
    scanFolder: (path: string) => Promise<void>
    updateImage: (id: string, updates: Partial<ImageItem>) => void
    createGroup: (imageIds: string[], name?: string) => void
    resetStore: () => void

    // Tag Actions
    createTag: (name: string, categoryId?: string) => void
    deleteTag: (tagName: string) => void
    deleteCategory: (categoryId: string) => void
    addTagToImages: (tagName: string, imageIds: string[]) => void
    removeTagFromImages: (tagName: string, imageIds: string[]) => void
    toggleFilterTag: (tagName: string) => void
    toggleFilterFolder: (path: string) => void
    ungroup: (groupId: string) => void
    removeFromGroup: (groupId: string, imageId: string) => void
}

export const useImageStore = create<AppState>((set, get) => ({
    images: [],
    groups: [],
    tags: [
        { id: 'cat_general', name: 'General', color: '#94a3b8', tags: ['Favorite', 'To Review'] }
    ],
    folders: [],
    isLoading: false,
    filterTags: new Set(),
    filterFolders: new Set(),
    draggingIds: [],
    searchQuery: '',

    setDraggingIds: (ids) => set({ draggingIds: ids }),
    setSearchQuery: (query) => set({ searchQuery: query }),

    renameImage: (id, newName) => {
        const { images } = get()
        const newImages = images.map(img =>
            img.id === id ? { ...img, displayName: newName } : img
        )
        set({ images: newImages })
        api.storeSet('images', newImages)
    },

    loadFromStore: async () => {
        // Load persisted data
        const savedImages = await api.storeGet('images') || []
        const savedGroups = await api.storeGet('groups') || []
        const savedTags = await api.storeGet('tags') || []
        const savedFolders = await api.storeGet('folders') || []

        set({
            images: savedImages,
            groups: savedGroups,
            tags: savedTags.length > 0 ? savedTags : get().tags,
            folders: savedFolders
        })
    },

    openFolder: async () => {
        const path = await api.openDirectory()
        if (path) {
            await get().scanFolder(path)
        }
    },

    removeFolder: (path: string) => {
        const { folders, images } = get()
        const newFolders = folders.filter(f => f !== path)

        // Remove images belonging to this folder
        // Simple string check: if image path starts with folder path
        const newImages = images.filter(img => !img.filePath.startsWith(path))

        set({ folders: newFolders, images: newImages })
        api.storeSet('folders', newFolders)
        api.storeSet('images', newImages)
    },

    scanFolder: async (path: string) => {
        const { folders } = get()
        // Avoid adding duplicate folder
        if (!folders.includes(path)) {
            const newFolders = [...folders, path]
            set({ isLoading: true, folders: newFolders })
            api.storeSet('folders', newFolders)
        } else {
            set({ isLoading: true })
        }

        try {
            const files = await api.scanDirectory(path)

            // Merge with existing images prevent duplicates based on filePath
            const currentImages = get().images
            const existingPaths = new Set(currentImages.map(img => img.filePath))

            const newImages: ImageItem[] = files
                .filter(f => !existingPaths.has(f.path))
                .map(f => ({
                    id: uuidv4(),
                    filePath: f.path,
                    displayName: f.name,
                    tags: [],
                    createdAt: Date.now()
                }))

            const updatedImages = [...currentImages, ...newImages]

            set({ images: updatedImages })
            api.storeSet('images', updatedImages)

        } catch (e) {
            console.error(e)
            // Rollback folder add if failed? 
        } finally {
            set({ isLoading: false })
        }
    },

    updateImage: (id, updates) => {
        const { images } = get()
        const newImages = images.map(img =>
            img.id === id ? { ...img, ...updates } : img
        )
        set({ images: newImages })
        api.storeSet('images', newImages)
    },

    createGroup: (imageIds, name = 'New Group') => {
        const { groups, images } = get()
        const groupId = uuidv4()

        // Create new group
        const newGroup: ImageGroup = {
            id: groupId,
            name,
            itemIds: imageIds,
            representativeImageId: imageIds[0],
            collapsed: true
        }

        // Update images with group ID
        const newImages = images.map(img =>
            imageIds.includes(img.id) ? { ...img, groupId } : img
        )

        const newGroups = [...groups, newGroup]

        set({ groups: newGroups, images: newImages })
        api.storeSet('groups', newGroups)
        api.storeSet('images', newImages)
    },

    resetStore: () => {
        set({
            images: [],
            groups: [],
            folders: [],
            filterTags: new Set()
        })
        api.storeSet('images', [])
        api.storeSet('groups', [])
        api.storeSet('folders', [])
    },

    createTag: (name, categoryId = 'cat_general') => {
        const { tags } = get()
        // Simple implementation: Add to specific category
        // Ideally we should have a separate Tag entity, but here tags are just strings inside categories for simplicity? 
        // specific requirement said "Tagged by Category". 
        // Let's assume `tags` in TagCategory are simple strings for now, OR we need a real Tag ID map.
        // Refactoring `tags` in TagCategory to be IDs would be better but let's stick to string names for simplicity if unique.
        // actually, let's treat `tags` string array as "Tag Names" which are unique.

        const newTags = tags.map(cat => {
            if (cat.id === categoryId) {
                if (cat.tags.includes(name)) return cat;
                return { ...cat, tags: [...cat.tags, name] }
            }
            return cat
        })
        set({ tags: newTags })
        api.storeSet('tags', newTags)
    },

    addTagToImages: (tagName, imageIds) => {
        const { images } = get()
        const newImages = images.map(img => {
            if (imageIds.includes(img.id)) {
                const currentTags = new Set(img.tags)
                currentTags.add(tagName)
                return { ...img, tags: Array.from(currentTags) }
            }
            return img
        })
        set({ images: newImages })
        api.storeSet('images', newImages)
    },

    removeTagFromImages: (tagName, imageIds) => {
        const { images } = get()
        const newImages = images.map(img => {
            if (imageIds.includes(img.id)) {
                return { ...img, tags: img.tags.filter(t => t !== tagName) }
            }
            return img
        })
        set({ images: newImages })
        api.storeSet('images', newImages)
    },

    toggleFilterTag: (tagName) => {
        const { filterTags } = get()
        const newSet = new Set(filterTags)
        if (newSet.has(tagName)) newSet.delete(tagName)
        else newSet.add(tagName)
        set({ filterTags: newSet })
    },

    toggleFilterFolder: (path) => {
        const { filterFolders } = get()
        const newSet = new Set(filterFolders)
        if (newSet.has(path)) newSet.delete(path)
        else newSet.add(path)
        set({ filterFolders: newSet })
    },

    deleteCategory: (categoryId) => {
        const { tags } = get()
        const newTags = tags.filter(c => c.id !== categoryId)
        set({ tags: newTags })
        api.storeSet('tags', newTags)
    },

    deleteTag: (tagName) => {
        const { tags, images, filterTags } = get()

        // 1. Remove from Categories
        const newTags = tags.map(cat => ({
            ...cat,
            tags: cat.tags.filter(t => t !== tagName)
        }))

        // 2. Remove from Images (Cascade)
        const newImages = images.map(img => ({
            ...img,
            tags: img.tags.filter(t => t !== tagName)
        }))

        // 3. Remove from Filters
        const newFilterTags = new Set(filterTags)
        newFilterTags.delete(tagName)

        set({ tags: newTags, images: newImages, filterTags: newFilterTags })
        api.storeSet('tags', newTags)
        api.storeSet('images', newImages)
    },

    ungroup: (groupId) => {
        const { groups, images } = get()
        const newGroups = groups.filter(g => g.id !== groupId)

        // Remove groupId from all images in this group
        const newImages = images.map(img =>
            img.groupId === groupId ? { ...img, groupId: undefined } : img
        )

        set({ groups: newGroups, images: newImages })
        api.storeSet('groups', newGroups)
        api.storeSet('images', newImages)
    },

    removeFromGroup: (groupId, imageId) => {
        const { groups, images } = get()
        const group = groups.find(g => g.id === groupId)
        if (!group) return

        const newItemIds = group.itemIds.filter(id => id !== imageId)

        // If less than 2 items remain, dissolve the group
        if (newItemIds.length < 2) {
            get().ungroup(groupId)
            return
        }

        // Update Group
        const newGroups = groups.map(g =>
            g.id === groupId ? { ...g, itemIds: newItemIds } : g
        )

        // Update Image
        const newImages = images.map(img =>
            img.id === imageId ? { ...img, groupId: undefined } : img
        )

        set({ groups: newGroups, images: newImages })
        api.storeSet('groups', newGroups)
        api.storeSet('images', newImages)
    }
}))
