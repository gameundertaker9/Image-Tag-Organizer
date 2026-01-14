import { useEffect } from 'react'
import { useImageStore } from './store/useImageStore'
import Sidebar from './components/Sidebar'
import ImageGrid from './components/ImageGrid'
// Fix: Named import for SetupWizard
import { SetupWizard } from './components/SetupWizard'
import { FaPlus, FaSearch } from 'react-icons/fa'
// Fix: Removed missing react-hot-toast
import './App.css'

function App() {
    const { loadFromStore, folders, openFolder, isLoading, searchQuery, setSearchQuery } = useImageStore()

    useEffect(() => {
        loadFromStore()
    }, [])

    return (
        <div className="app-container">
            <Sidebar />
            <main className="main-content">
                <header className="toolbar glass-panel">
                    <h1 className="app-title">Image Organizer</h1>
                    <div className="toolbar-actions">
                        <button className="btn-secondary" onClick={openFolder}>
                            <FaPlus /> Import Folder
                        </button>
                        <div className="search-bar">
                            <FaSearch className="search-icon" />
                            <input
                                type="text"
                                placeholder="Search..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        {isLoading && <span className="loading-badge">Loading...</span>}
                    </div>
                </header>

                <div className="content-scroll">
                    {folders.length === 0 ? (
                        <SetupWizard onImport={openFolder} />
                    ) : (
                        <ImageGrid />
                    )}
                </div>
            </main>
        </div>
    )
}

export default App
