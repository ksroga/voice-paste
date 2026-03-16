import { autoUpdater } from 'electron-updater'
import { app } from 'electron'

export function setupAutoUpdater(): void {
  // Don't check for updates in dev mode
  if (!app.isPackaged) return

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    console.log('Checking for updates...')
  })

  autoUpdater.on('update-available', (info) => {
    console.log(`Update available: v${info.version}`)
  })

  autoUpdater.on('update-not-available', () => {
    console.log('App is up to date')
  })

  autoUpdater.on('download-progress', (progress) => {
    console.log(`Download progress: ${progress.percent.toFixed(1)}%`)
  })

  autoUpdater.on('update-downloaded', (info) => {
    console.log(`Update downloaded: v${info.version} — will install on quit`)
  })

  autoUpdater.on('error', (err) => {
    console.error('Auto-update error:', err.message)
  })

  // Check for updates after a short delay (don't block app startup)
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      console.error('Update check failed:', err.message)
    })
  }, 5000)
}
