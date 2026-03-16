import { clipboard } from 'electron'
import { exec } from 'child_process'

export async function pasteText(text: string): Promise<void> {
  clipboard.writeText(text)

  if (process.platform === 'win32') {
    // Small delay to ensure clipboard is ready, then Ctrl+V via WScript.Shell
    return new Promise((resolve) => {
      setTimeout(() => {
        exec(
          `powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $ws.SendKeys('^v')"`,
          { timeout: 3000 },
          () => resolve()
        )
      }, 100)
    })
  }
}
