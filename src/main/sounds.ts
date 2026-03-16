import { exec } from 'child_process'
import { join } from 'path'

export function playSound(soundName: 'start' | 'stop'): void {
  if (process.platform !== 'win32') return

  try {
    const soundPath = join(__dirname, `../../resources/sounds/${soundName}.mp3`)

    // Use PowerShell MediaPlayer for MP3 support
    exec(
      `powershell -NoProfile -Command "Add-Type -AssemblyName PresentationCore; $p = New-Object System.Windows.Media.MediaPlayer; $p.Open([Uri]'${soundPath.replace(/\\/g, '\\\\')}'); $p.Play(); Start-Sleep -Milliseconds 1500"`,
      () => {}
    )
  } catch {
    // non-critical
  }
}

export function destroySoundWindow(): void {
  // no-op, kept for API compatibility
}
