import { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { getConfig, saveConfig, getApiKey, saveApiKey, applyAutoStart } from './config'
import { getEntries, addEntry, deleteEntry, clearHistory } from './db'
import { transcribe, resetClient, validateApiKey } from './groq'
import { pasteText } from './paste'
import { createHotkeyManager } from './hotkey'
import { showOverlay, hideOverlay, destroyOverlay } from './overlay'
import { playSound, destroySoundWindow } from './sounds'
import { duckAudio, restoreAudio } from './audio-control'
import { getActiveWindow, buildContextHint } from './active-window'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isRecording = false
let activeWindowHint = ''

const hotkeyManager = createHotkeyManager()

// ── IPC Handlers ──────────────────────────────────────────────

function registerIpcHandlers(): void {
  // Settings
  ipcMain.handle('settings:get', () => {
    return JSON.parse(JSON.stringify(getConfig()))
  })
  ipcMain.handle('settings:save', (_e, config) => {
    saveConfig(config)
    resetClient()
    if (config.hotkey) {
      hotkeyManager.restart(config.hotkey)
    }
    return null
  })
  ipcMain.handle('settings:get-api-key', () => {
    return getApiKey() || ''
  })
  ipcMain.handle('settings:save-api-key', (_e, key: string) => {
    saveApiKey(key)
    resetClient()
    return null
  })
  ipcMain.handle('settings:validate-api-key', async (_e, key: string) => {
    return await validateApiKey(key)
  })

  // History
  ipcMain.handle('history:get', (_e, limit?: number, offset?: number) => {
    return JSON.parse(JSON.stringify(getEntries(limit, offset)))
  })
  ipcMain.handle('history:delete', (_e, id: number) => {
    deleteEntry(id)
    return null
  })
  ipcMain.handle('history:clear', () => {
    clearHistory()
    return null
  })

  // Audio data from renderer → transcribe → paste
  ipcMain.handle('recording:data', async (_e, buffer: ArrayBuffer) => {
    try {
      const config = getConfig()
      const text = await transcribe(
        Buffer.from(buffer),
        config.primaryLanguage,
        config.languages,
        activeWindowHint
      )

      if (text && text.trim()) {
        const entry = addEntry(text.trim())
        mainWindow?.webContents.send('transcription:result', {
          text: entry.text,
          id: entry.id
        })
        await pasteText(text.trim())
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transcription failed'
      console.error('Transcription error:', message)
      mainWindow?.webContents.send('transcription:error', { message })
    }
  })
}

// ── Hotkey → Recording flow ───────────────────────────────────

function setupHotkey(): void {
  hotkeyManager.on('recording-start', async () => {
    if (isRecording) return
    isRecording = true

    // Capture active window context if experimental feature is enabled
    const config = getConfig()
    if (config.experimentalContext) {
      try {
        const windowInfo = await getActiveWindow()
        activeWindowHint = buildContextHint(windowInfo)
        console.log(`Recording started (context: ${windowInfo.processName} → "${(activeWindowHint || 'generic').slice(0, 60)}")`)
      } catch {
        activeWindowHint = ''
        console.log('Recording started (context fetch failed)')
      }
    } else {
      activeWindowHint = ''
      console.log('Recording started')
    }

    playSound('start')
    showOverlay()
    duckAudio().catch(() => {})

    mainWindow?.webContents.send('recording:start')
    updateTrayIcon(true)
  })

  hotkeyManager.on('recording-stop', async () => {
    if (!isRecording) return
    isRecording = false
    console.log('Recording stopped')

    playSound('stop')
    hideOverlay()
    restoreAudio().catch(() => {})

    mainWindow?.webContents.send('recording:stop')
    updateTrayIcon(false)
  })

  const config = getConfig()
  hotkeyManager.start(config.hotkey)
}

// ── Tray ──────────────────────────────────────────────────────

function updateTrayIcon(recording: boolean): void {
  if (!tray) return
  const iconName = recording ? 'tray-recording.png' : 'tray-idle.png'
  const icon = nativeImage.createFromPath(
    join(__dirname, '../../resources', iconName)
  )
  tray.setImage(icon)
  tray.setToolTip(recording ? 'VoicePaste — Nagrywanie...' : 'VoicePaste')
}

function createTray(): void {
  const icon = nativeImage.createFromPath(
    join(__dirname, '../../resources/tray-idle.png')
  )
  tray = new Tray(icon)

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Otwórz',
      click: () => {
        mainWindow?.show()
        mainWindow?.focus()
      }
    },
    {
      label: 'Ustawienia',
      click: () => {
        mainWindow?.show()
        mainWindow?.focus()
        mainWindow?.webContents.send('navigate', 'settings')
      }
    },
    { type: 'separator' },
    {
      label: 'Wyjdź',
      click: () => {
        hotkeyManager.stop()
        destroyOverlay()
        destroySoundWindow()
        mainWindow?.removeAllListeners('close')
        app.quit()
      }
    }
  ])

  tray.setToolTip('VoicePaste')
  tray.setContextMenu(contextMenu)

  tray.on('double-click', () => {
    mainWindow?.show()
    mainWindow?.focus()
  })
}

// ── Window ────────────────────────────────────────────────────

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 480,
    height: 600,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('close', (e) => {
    e.preventDefault()
    mainWindow?.hide()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// ── App lifecycle ─────────────────────────────────────────────

app.whenReady().then(() => {
  applyAutoStart()
  registerIpcHandlers()
  createTray()
  createWindow()
  setupHotkey()
})

app.on('window-all-closed', () => {
  // keep running in tray
})
