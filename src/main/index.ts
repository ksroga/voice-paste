import { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, dialog, shell, safeStorage } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

// For Electron APIs (nativeImage, loadFile) — asar paths work fine
function resourcePath(...segments: string[]): string {
  return join(__dirname, '../../resources', ...segments)
}

// For external processes (PowerShell, afplay) — need real filesystem path
function resourcePathUnpacked(...segments: string[]): string {
  if (app.isPackaged) {
    // asarUnpack puts files in app.asar.unpacked/
    return join(__dirname.replace('app.asar', 'app.asar.unpacked'), '../../resources', ...segments)
  }
  return join(__dirname, '../../resources', ...segments)
}
import { getConfig, saveConfig, getApiKey, saveApiKey, applyAutoStart } from './config'
import { getEntries, getEntry, addEntry, deleteEntry, clearHistory, closeDb } from './db'
import { transcribe, resetClient, validateApiKey } from './groq'
import { pasteText } from './paste'
import { createHotkeyManager } from './hotkey'
import { showOverlay, hideOverlay, setOverlayTranscribing, setOverlayMessage, destroyOverlay } from './overlay'
import { playSound, destroySoundWindow } from './sounds'
import { duckAudio, restoreAudio } from './audio-control'
import { getActiveWindow, buildContextHint } from './active-window'
import { setupAutoUpdater } from './updater'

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
    if (typeof config !== 'object' || config === null || Array.isArray(config)) return null
    saveConfig(config)
    resetClient()
    if (config.hotkey) {
      hotkeyManager.restart(config.hotkey)
    }
    // Refresh tray menu when language changes
    if (config.uiLanguage && tray) {
      tray.setContextMenu(buildTrayMenu())
    }
    return null
  })
  ipcMain.handle('settings:get-api-key', () => {
    return getApiKey() || ''
  })
  ipcMain.handle('settings:save-api-key', (_e, key: string) => {
    if (typeof key !== 'string') return null
    saveApiKey(key)
    resetClient()
    return null
  })
  ipcMain.handle('settings:validate-api-key', async (_e, key: string) => {
    return await validateApiKey(key)
  })

  // History
  ipcMain.handle('history:get', (_e, limit?: number, offset?: number) => {
    if (limit !== undefined && (typeof limit !== 'number' || limit < 0 || !Number.isInteger(limit))) return []
    if (offset !== undefined && (typeof offset !== 'number' || offset < 0 || !Number.isInteger(offset))) return []
    return JSON.parse(JSON.stringify(getEntries(limit, offset)))
  })
  ipcMain.handle('history:delete', (_e, id: number) => {
    if (typeof id !== 'number' || id <= 0 || !Number.isInteger(id)) return null
    deleteEntry(id)
    return null
  })
  ipcMain.handle('history:get-entry', (_e, id: number) => {
    const entry = getEntry(id)
    return entry ? JSON.parse(JSON.stringify(entry)) : null
  })
  ipcMain.handle('history:clear', () => {
    clearHistory()
    return null
  })

  // Hotkey control (pause while recording hotkey in settings)
  ipcMain.handle('hotkey:pause', () => {
    hotkeyManager.pause()
    return null
  })
  ipcMain.handle('hotkey:resume', () => {
    hotkeyManager.resume()
    return null
  })

  // Window control
  ipcMain.on('shell:open-external', (_e, url: string) => {
    if (typeof url === 'string' && url.startsWith('https://')) {
      void shell.openExternal(url)
    }
  })

  ipcMain.on('window:minimize', () => {
    mainWindow?.minimize()
  })
  ipcMain.on('window:close', () => {
    mainWindow?.hide()
  })
  // Backup: renderer detected keyup that uiohook missed (window focused)
  ipcMain.on('recording:force-stop', () => {
    if (isRecording) {
      isRecording = false
      console.log('Recording force-stopped (renderer keyup backup)')
      playSound('stop')
      setOverlayTranscribing()
      restoreAudio().catch(() => {})
      mainWindow?.webContents.send('recording:stop')
      updateTrayIcon(false)
    }
  })

  ipcMain.on('overlay:dismiss', () => {
    hideOverlay()
  })
  ipcMain.on('overlay:dismiss-with-message', (_e, message: string) => {
    if (typeof message !== 'string' || message.length > 200) return
    setOverlayMessage(message)
    mainWindow?.webContents.send('recording:discarded')
    setTimeout(() => hideOverlay(), 600)
  })

  // App reset — delete all local data and restart
  ipcMain.handle('app:reset', async () => {
    const { rmSync, existsSync } = require('fs')
    const userDataPath = app.getPath('userData')

    hotkeyManager.stop()
    closeDb()

    // Delete config, history, and any cached data
    const filesToDelete = ['config.json', 'history.db', 'history.db-wal', 'history.db-shm']
    for (const file of filesToDelete) {
      const p = join(userDataPath, file)
      if (existsSync(p)) {
        rmSync(p, { force: true })
      }
    }

    // Relaunch the app
    app.relaunch()
    app.exit(0)
  })

  // Settings export — decrypt API key so it's portable across machines
  ipcMain.handle('settings:export', async () => {
    const { readFileSync, existsSync, writeFileSync } = require('fs')
    const userDataPath = app.getPath('userData')
    const configPath = join(userDataPath, 'config.json')

    if (!existsSync(configPath)) return false

    const result = await dialog.showSaveDialog({
      title: 'Export Settings',
      defaultPath: 'voicepaste-settings.json',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })

    if (result.canceled || !result.filePath) return false

    const parsed = JSON.parse(readFileSync(configPath, 'utf-8'))

    // Replace encrypted API key with portable plain-text version
    const apiKey = getApiKey()
    if (apiKey) {
      parsed._exportedApiKey = Buffer.from(apiKey).toString('base64')
    }
    delete parsed.encryptedApiKey

    writeFileSync(result.filePath, JSON.stringify(parsed, null, 2), 'utf-8')
    return true
  })

  // Settings import — re-encrypt API key for this machine
  ipcMain.handle('settings:import', async () => {
    const { readFileSync, writeFileSync } = require('fs')
    const userDataPath = app.getPath('userData')
    const configPath = join(userDataPath, 'config.json')

    const result = await dialog.showOpenDialog({
      title: 'Import Settings',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile']
    })

    if (result.canceled || !result.filePaths[0]) return false

    try {
      const data = readFileSync(result.filePaths[0], 'utf-8')
      const parsed = JSON.parse(data)
      if (typeof parsed !== 'object' || parsed === null) return false

      // Whitelist allowed config keys
      const allowedKeys = new Set([
        'hotkey', 'microphoneId', 'languages', 'primaryLanguage',
        'onboardingDone', 'autoStart', 'uiLanguage', 'experimentalContext',
        'keepClipboard', 'audioProcessing', '_exportedApiKey'
      ])
      for (const key of Object.keys(parsed)) {
        if (!allowedKeys.has(key)) {
          delete parsed[key]
        }
      }

      // Re-encrypt the API key for this machine
      if (parsed._exportedApiKey) {
        const plainKey = Buffer.from(parsed._exportedApiKey, 'base64').toString('utf-8')
        if (safeStorage.isEncryptionAvailable()) {
          parsed.encryptedApiKey = safeStorage.encryptString(plainKey).toString('base64')
        } else {
          parsed.encryptedApiKey = parsed._exportedApiKey
        }
        delete parsed._exportedApiKey
      }

      writeFileSync(configPath, JSON.stringify(parsed, null, 2), 'utf-8')
      app.relaunch()
      app.exit(0)
      return true
    } catch {
      return false
    }
  })

  // Audio data from renderer → transcribe → paste
  ipcMain.handle('recording:data', async (_e, buffer: ArrayBuffer) => {
    if (!(buffer instanceof ArrayBuffer) && !Buffer.isBuffer(buffer)) return
    if (buffer.byteLength > 25 * 1024 * 1024) {
      console.error('Recording buffer exceeds 25MB limit')
      mainWindow?.webContents.send('transcription:error', { message: 'Audio too large (max 25MB)' })
      hideOverlay()
      return
    }
    try {
      const config = getConfig()
      const result = await transcribe(
        Buffer.from(buffer),
        config.primaryLanguage,
        config.languages,
        activeWindowHint
      )

      if (result.text && result.text.trim()) {
        const entry = addEntry(result.text.trim(), result.meta)
        mainWindow?.webContents.send('transcription:result', {
          text: entry.text,
          id: entry.id
        })
        hideOverlay()
        await pasteText(result.text.trim(), config.keepClipboard)
      } else {
        hideOverlay()
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transcription failed'
      console.error('Transcription error:', message)
      mainWindow?.webContents.send('transcription:error', { message })
      hideOverlay()
    }
  })
}

// ── Hotkey → Recording flow ───────────────────────────────────

function setupHotkey(): void {
  hotkeyManager.on('recording-start', async () => {
    if (isRecording) return

    // Block recording if onboarding not done or no API key configured
    const config = getConfig()
    const apiKey = getApiKey()
    if (!config.onboardingDone || !apiKey) {
      console.log('Recording blocked — onboarding not completed or no API key')
      return
    }

    isRecording = true

    // Capture active window context if experimental feature is enabled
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
    setOverlayTranscribing()
    restoreAudio().catch(() => {})

    mainWindow?.webContents.send('recording:stop')
    updateTrayIcon(false)
  })

  const config = getConfig()
  hotkeyManager.start(config.hotkey)
}

// ── Tray ──────────────────────────────────────────────────────

const trayLabels: Record<string, { open: string; settings: string; quit: string; recording: string }> = {
  en: { open: 'Open', settings: 'Settings', quit: 'Quit', recording: 'Recording...' },
  pl: { open: 'Otwórz', settings: 'Ustawienia', quit: 'Wyjdź', recording: 'Nagrywanie...' },
  de: { open: 'Öffnen', settings: 'Einstellungen', quit: 'Beenden', recording: 'Aufnahme...' },
  es: { open: 'Abrir', settings: 'Configuración', quit: 'Salir', recording: 'Grabando...' },
  fr: { open: 'Ouvrir', settings: 'Paramètres', quit: 'Quitter', recording: 'Enregistrement...' },
  zh: { open: '打开', settings: '设置', quit: '退出', recording: '录音中...' },
  ja: { open: '開く', settings: '設定', quit: '終了', recording: '録音中...' },
  pt: { open: 'Abrir', settings: 'Configurações', quit: 'Sair', recording: 'Gravando...' }
}

function getTrayLang() {
  const config = getConfig()
  return trayLabels[config.uiLanguage] || trayLabels.en
}

function updateTrayIcon(recording: boolean): void {
  if (!tray) return
  const iconName = recording ? 'tray-recording.png' : 'tray-idle.png'
  const icon = nativeImage.createFromPath(
    resourcePath(iconName)
  )
  tray.setImage(icon)
  const lang = getTrayLang()
  tray.setToolTip(recording ? `VoicePaste — ${lang.recording}` : 'VoicePaste')
}

function buildTrayMenu(): Electron.Menu {
  const lang = getTrayLang()
  return Menu.buildFromTemplate([
    {
      label: lang.open,
      click: () => {
        mainWindow?.show()
        mainWindow?.focus()
      }
    },
    {
      label: lang.settings,
      click: () => {
        mainWindow?.show()
        mainWindow?.focus()
        mainWindow?.webContents.send('navigate', 'settings')
      }
    },
    { type: 'separator' },
    {
      label: lang.quit,
      click: () => {
        hotkeyManager.stop()
        destroyOverlay()
        destroySoundWindow()
        mainWindow?.removeAllListeners('close')
        app.quit()
      }
    }
  ])
}

function createTray(): void {
  const icon = nativeImage.createFromPath(
    resourcePath('tray-idle.png')
  )
  tray = new Tray(icon)

  const contextMenu = buildTrayMenu()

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
    width: 420,
    height: 700,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    autoHideMenuBar: true,
    backgroundColor: '#0f0a1e',
    icon: resourcePath('icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('close', (e) => {
    e.preventDefault()
    mainWindow?.hide()
  })

  // Apply CSP in production only (dev uses Vite dev server which needs different origins)
  if (!is.dev) {
    mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://api.groq.com; media-src 'self' blob:; img-src 'self' data:"
          ]
        }
      })
    })
  }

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
  setupAutoUpdater()
})

app.on('window-all-closed', () => {
  // keep running in tray
})
