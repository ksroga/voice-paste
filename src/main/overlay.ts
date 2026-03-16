import { BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

let overlayWindow: BrowserWindow | null = null

function getActiveDisplay() {
  const cursorPoint = screen.getCursorScreenPoint()
  return screen.getDisplayNearestPoint(cursorPoint)
}

function createOverlayWindow(display: Electron.Display): BrowserWindow {
  const { x, y, width, height } = display.workArea

  const winWidth = 200
  const winHeight = 32

  const win = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    x: x + Math.round((width - winWidth) / 2),
    y: y + height - winHeight - 20,
    frame: false,
    backgroundColor: '#0f0a1e',
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: false,
    show: false,
    webPreferences: {
      sandbox: true,
      backgroundThrottling: false
    }
  })

  win.setIgnoreMouseEvents(true)

  if (is.dev) {
    win.loadFile(join(__dirname, '../../src/renderer/overlay.html'))
  } else {
    win.loadFile(join(__dirname, '../renderer/overlay.html'))
  }

  return win
}

export function showOverlay(): void {
  const display = getActiveDisplay()

  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.destroy()
  }
  overlayWindow = createOverlayWindow(display)
  overlayWindow.show()
}

export function setOverlayMessage(message: string): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.executeJavaScript(`showMessage(${JSON.stringify(message)})`).catch(() => {})
  }
}

export function setOverlayTranscribing(): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.executeJavaScript('switchToTranscribing()').catch(() => {})
  }
}

export function hideOverlay(): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.hide()
  }
}

export function destroyOverlay(): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.destroy()
    overlayWindow = null
  }
}
