import { exec } from 'child_process'
import { join } from 'path'
import { app } from 'electron'

function getSoundPath(soundName: string): string {
  if (app.isPackaged) {
    // Sounds are asarUnpack'd — accessible on real filesystem
    return join(__dirname.replace('app.asar', 'app.asar.unpacked'), `../../resources/sounds/${soundName}.mp3`)
  }
  return join(__dirname, `../../resources/sounds/${soundName}.mp3`)
}

export function playSound(soundName: 'start' | 'stop'): void {
  if (soundName !== 'start' && soundName !== 'stop') return
  const soundPath = getSoundPath(soundName)
  const platform = process.platform

  try {
    if (platform === 'win32') {
      exec(
        `powershell -NoProfile -Command "Add-Type -AssemblyName PresentationCore; $p = New-Object System.Windows.Media.MediaPlayer; $p.Open([Uri]'${soundPath.replace(/\\/g, '\\\\')}'); $p.Play(); Start-Sleep -Milliseconds 1500"`,
        () => {}
      )
    } else if (platform === 'darwin') {
      exec(`afplay "${soundPath}"`, () => {})
    } else {
      exec(`paplay "${soundPath}" 2>/dev/null || mpv --no-terminal "${soundPath}" 2>/dev/null || aplay "${soundPath}"`, () => {})
    }
  } catch {
    // non-critical
  }
}

export function destroySoundWindow(): void {
  // no-op, kept for API compatibility
}
