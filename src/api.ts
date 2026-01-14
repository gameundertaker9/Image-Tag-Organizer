export const api = {
    openDirectory: async (): Promise<string | null> => {
        return window.ipcRenderer.invoke('dialog:openDirectory')
    },
    scanDirectory: async (path: string): Promise<{ path: string; name: string }[]> => {
        return window.ipcRenderer.invoke('fs:scan', path)
    },
    storeGet: async (key: string): Promise<any> => {
        return window.ipcRenderer.invoke('store:get', key)
    },
    storeSet: async (key: string, value: any): Promise<void> => {
        return window.ipcRenderer.invoke('store:set', key, value)
    },
    showInFolder: async (path: string): Promise<void> => {
        return window.ipcRenderer.invoke('fs:showInFolder', path)
    }
}
