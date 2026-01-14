export function SetupWizard({ onImport }: { onImport: () => void }) {
    return (
        <div className="setup-wizard">
            <h2>Welcome to Image Organizer</h2>
            <p>Start by selecting a folder containing your images.</p>
            <button className="btn-primary large" onClick={onImport}>
                Open Folder
            </button>
        </div>
    )
}
