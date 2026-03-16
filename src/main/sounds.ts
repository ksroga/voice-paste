import { exec } from 'child_process'
import { join } from 'path'

export function playSound(soundName: 'start' | 'stop'): void {
  if (soundName !== 'start' && soundName !== 'stop') return
  const soundPath = join(__dirname, `../../resources/sounds/${soundName}.mp3`)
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
      // Linux — try paplay (PulseAudio), fallback to aplay (ALSA)
      exec(`paplay "${soundPath}" 2>/dev/null || mpv --no-terminal "${soundPath}" 2>/dev/null || aplay "${soundPath}"`, () => {})
    }
  } catch {
    // non-critical
  }
}

export function destroySoundWindow(): void {
  // no-op, kept for API compatibility
}
