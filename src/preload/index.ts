import { contextBridge, ipcRenderer } from 'electron'

export interface ElectronAPI {
  // Settings
  getConfig(): Promise<import('../main/config').AppConfig>
  saveConfig(config: Partial<import('../main/config').AppConfig>): Promise<void>
  getApiKey(): Promise<string>
  saveApiKey(key: string): Promise<void>
  validateApiKey(key: string): Promise<{ valid: boolean; error?: string }>

  // History
  getHistory(limit?: number, offset?: number): Promise<import('../main/db').HistoryEntry[]>
  getHistoryEntry(id: number): Promise<import('../main/db').HistoryEntry | null>
  deleteHistoryEntry(id: number): Promise<void>
  clearHistory(): Promise<void>

  // Audio devices
  listDevices(): Promise<MediaDeviceInfo[]>

  // Recording events
  onRecordingStart(callback: () => void): void
  onRecordingStop(callback: () => void): void
  onRecordingDiscarded(callback: () => void): void
  sendAudioData(buffer: ArrayBuffer): Promise<void>

  // Navigation (from tray menu)
  onNavigate(callback: (view: string) => void): void

  // Transcription results
  onTranscriptionResult(callback: (data: { text: string; id: number }) => void): void
  onTranscriptionError(callback: (data: { message: string }) => void): void

  // Hotkey control
  pauseHotkey(): Promise<void>
  resumeHotkey(): Promise<void>

  // Force stop recording (backup for when uiohook misses keyup)
  forceStopRecording(): void

  // Overlay control
  dismissOverlay(): void
  dismissOverlayWithMessage(message: string): void

  // Window control
  minimizeWindow(): void
  closeWindow(): void

  // Shell
  openExternal(url: string): void

  // App reset
  resetApp(): Promise<void>

  // Settings export/import
  exportSettings(): Promise<boolean>
  importSettings(): Promise<boolean>
}

// Strip Vue reactive proxies — contextBridge requires plain objects
function toRaw<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj))
}

const api: ElectronAPI = {
  getConfig: () => ipcRenderer.invoke('settings:get'),
  saveConfig: (config) => ipcRenderer.invoke('settings:save', toRaw(config)),
  getApiKey: () => ipcRenderer.invoke('settings:get-api-key'),
  saveApiKey: (key) => ipcRenderer.invoke('settings:save-api-key', key),
  validateApiKey: (key) => ipcRenderer.invoke('settings:validate-api-key', key),

  getHistory: (limit, offset) => ipcRenderer.invoke('history:get', limit, offset),
  getHistoryEntry: (id) => ipcRenderer.invoke('history:get-entry', id),
  deleteHistoryEntry: (id) => ipcRenderer.invoke('history:delete', id),
  clearHistory: () => ipcRenderer.invoke('history:clear'),

  listDevices: () => ipcRenderer.invoke('devices:list'),

  onRecordingStart: (callback) => ipcRenderer.on('recording:start', callback),
  onRecordingStop: (callback) => ipcRenderer.on('recording:stop', callback),
  onRecordingDiscarded: (callback) => ipcRenderer.on('recording:discarded', callback),
  sendAudioData: (buffer) => ipcRenderer.invoke('recording:data', buffer),

  onNavigate: (callback) => ipcRenderer.on('navigate', (_e, view) => callback(view)),

  onTranscriptionResult: (callback) =>
    ipcRenderer.on('transcription:result', (_e, data) => callback(data)),
  onTranscriptionError: (callback) =>
    ipcRenderer.on('transcription:error', (_e, data) => callback(data)),

  pauseHotkey: () => ipcRenderer.invoke('hotkey:pause'),
  resumeHotkey: () => ipcRenderer.invoke('hotkey:resume'),

  forceStopRecording: () => ipcRenderer.send('recording:force-stop'),

  dismissOverlay: () => ipcRenderer.send('overlay:dismiss'),
  dismissOverlayWithMessage: (msg) => ipcRenderer.send('overlay:dismiss-with-message', msg),

  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  closeWindow: () => ipcRenderer.send('window:close'),

  openExternal: (url) => ipcRenderer.send('shell:open-external', url),

  resetApp: () => ipcRenderer.invoke('app:reset'),

  exportSettings: () => ipcRenderer.invoke('settings:export'),
  importSettings: () => ipcRenderer.invoke('settings:import')
}

contextBridge.exposeInMainWorld('api', api)
