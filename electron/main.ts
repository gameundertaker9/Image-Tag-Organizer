import { app, BrowserWindow, ipcMain, dialog, shell, nativeImage } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs/promises'
import Store from 'electron-store'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Defines
const ACTION_SCAN_DIR = 'fs:scan'
const ACTION_OPEN_DIALOG = 'dialog:openDirectory'
const ACTION_STORE_GET = 'store:get'
const ACTION_STORE_SET = 'store:set'

// Store init
const store = new Store()

// The built directory structure
process.env.APP_ROOT = path.join(__dirname, '..')

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

let win: BrowserWindow | null

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(process.env.VITE_PUBLIC, 'electron-vite.svg'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      webSecurity: false // Allow loading local resources (Use custom protocol in prod usually, but this is quicker for dev)
    },
    titleBarStyle: 'hiddenInset', // Mac style, looks good on Windows too sometimes or standard
    title: 'Image Organizer'
  })

  // Test active push message to Renderer-process.
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', (new Date).toLocaleString())
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

// Handlers
async function handleOpenDirectory() {
  const { canceled, filePaths } = await dialog.showOpenDialog(win!, {
    properties: ['openDirectory']
  })
  if (canceled) {
    return null
  }
  return filePaths[0]
}

async function scanDirectory(dir: string) {
  const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'])
  const files: { path: string, name: string }[] = []

  async function walk(directory: string) {
    try {
      const entries = await fs.readdir(directory, { withFileTypes: true })
      for (const entry of entries) {
        const fullPath = path.join(directory, entry.name)
        if (entry.isDirectory()) {
          await walk(fullPath)
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase()
          if (imageExtensions.has(ext)) {
            files.push({ path: fullPath, name: entry.name })
          }
        }
      }
    } catch (e) {
      console.error('Failed to read dir', directory, e)
    }
  }

  await walk(dir)
  return files
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(() => {
  ipcMain.handle(ACTION_OPEN_DIALOG, handleOpenDirectory)
  ipcMain.handle(ACTION_SCAN_DIR, (_event, dir) => scanDirectory(dir))
  ipcMain.handle(ACTION_STORE_GET, (_event, key) => store.get(key))
  ipcMain.handle(ACTION_STORE_SET, (_event, key, val) => store.set(key, val))
  ipcMain.handle('fs:showInFolder', (_event, path) => shell.showItemInFolder(path))

  ipcMain.on('ondragstart', async (event, { filePath }) => {
    try {
      // Use system file icon for drag - safest option for compatibility (especially WebP)
      const icon = await app.getFileIcon(filePath)
      event.sender.startDrag({
        file: filePath,
        icon: icon
      })
    } catch (e) {
      // Ultimate fallback: Try to drag with just the file path (if icon fails completely)
      // Or create an empty image
      console.error("Failed to get file icon", e)
      event.sender.startDrag({
        file: filePath,
        icon: nativeImage.createEmpty()
      })
    }
  })

  createWindow()
})
