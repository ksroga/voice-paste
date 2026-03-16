import { clipboard } from 'electron'
import { exec } from 'child_process'

function simulatePaste(): Promise<void> {
  return new Promise((resolve) => {
    const platform = process.platform

    if (platform === 'win32') {
      exec(
        `powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $ws.SendKeys('^v')"`,
        { timeout: 3000 },
        () => resolve()
      )
    } else if (platform === 'darwin') {
      exec(
        `osascript -e 'tell application "System Events" to keystroke "v" using command down'`,
        { timeout: 3000 },
        () => resolve()
      )
    } else {
      // Linux — try xdotool first, fallback to xclip
      exec(
        `xdotool key ctrl+v`,
        { timeout: 3000 },
        () => resolve()
      )
    }
  })
}

export async function pasteText(text: string, keepInClipboard: boolean): Promise<void> {
  const previousClipboard = clipboard.readText()

  clipboard.writeText(text)

  // Small delay to ensure clipboard is ready
  await new Promise((r) => setTimeout(r, 100))
  await simulatePaste()

  if (!keepInClipboard) {
    await new Promise<void>((resolve) => {
      setTimeout(() => {
        if (previousClipboard) {
          clipboard.writeText(previousClipboard)
        } else {
          clipboard.clear()
        }
        resolve()
      }, 300)
    })
  }
}
