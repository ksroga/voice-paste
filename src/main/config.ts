import { app, safeStorage } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'

export interface AppConfig {
  hotkey: string
  microphoneId: string
  languages: string[]
  primaryLanguage: string
  onboardingDone: boolean
  autoStart: boolean
  uiLanguage: string
  experimentalContext: boolean
  keepClipboard: boolean
  audioProcessing: boolean
}

interface StoredConfig extends AppConfig {
  encryptedApiKey?: string
}

const defaults: StoredConfig = {
  hotkey: 'Ctrl+Win',
  microphoneId: 'default',
  languages: ['en'],
  primaryLanguage: 'en',
  onboardingDone: false,
  autoStart: true,
  uiLanguage: 'en',
  experimentalContext: false,
  keepClipboard: false,
  audioProcessing: true
}

function configPath(): string {
  return join(app.getPath('userData'), 'config.json')
}

function readStore(): StoredConfig {
  try {
    if (existsSync(configPath())) {
      const data = readFileSync(configPath(), 'utf-8')
      return { ...defaults, ...JSON.parse(data) }
    }
  } catch {
    // corrupted file — use defaults
  }
  return { ...defaults }
}

function writeStore(config: StoredConfig): void {
  writeFileSync(configPath(), JSON.stringify(config, null, 2), 'utf-8')
}

export function getConfig(): AppConfig {
  const store = readStore()
  return {
    hotkey: store.hotkey,
    microphoneId: store.microphoneId,
    languages: store.languages,
    primaryLanguage: store.primaryLanguage,
    onboardingDone: store.onboardingDone,
    autoStart: store.autoStart,
    uiLanguage: store.uiLanguage,
    experimentalContext: store.experimentalContext,
    keepClipboard: store.keepClipboard,
    audioProcessing: store.audioProcessing
  }
}

export function saveConfig(config: Partial<AppConfig>): void {
  const store = readStore()
  if (config.hotkey !== undefined) store.hotkey = config.hotkey
  if (config.microphoneId !== undefined) store.microphoneId = config.microphoneId
  if (config.languages !== undefined) store.languages = config.languages
  if (config.primaryLanguage !== undefined) store.primaryLanguage = config.primaryLanguage
  if (config.onboardingDone !== undefined) store.onboardingDone = config.onboardingDone
  if (config.uiLanguage !== undefined) store.uiLanguage = config.uiLanguage
  if (config.experimentalContext !== undefined) store.experimentalContext = config.experimentalContext
  if (config.keepClipboard !== undefined) store.keepClipboard = config.keepClipboard
  if (config.audioProcessing !== undefined) store.audioProcessing = config.audioProcessing
  if (config.autoStart !== undefined) {
    store.autoStart = config.autoStart
    app.setLoginItemSettings({ openAtLogin: config.autoStart })
  }
  writeStore(store)
}

export function applyAutoStart(): void {
  const store = readStore()
  app.setLoginItemSettings({ openAtLogin: store.autoStart })
}

export function getApiKey(): string {
  const store = readStore()
  if (!store.encryptedApiKey) return ''
  try {
    return safeStorage.decryptString(Buffer.from(store.encryptedApiKey, 'base64'))
  } catch {
    // fallback: maybe stored as plain base64 (if encryption wasn't available)
    try {
      return Buffer.from(store.encryptedApiKey, 'base64').toString('utf-8')
    } catch {
      return ''
    }
  }
}

export function saveApiKey(key: string): void {
  const store = readStore()
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(key)
    store.encryptedApiKey = encrypted.toString('base64')
  } else {
    console.warn('WARNING: safeStorage unavailable — API key stored as base64 (not encrypted). This is less secure.')
    store.encryptedApiKey = Buffer.from(key).toString('base64')
  }
  writeStore(store)
}
