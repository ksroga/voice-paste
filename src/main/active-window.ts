import { exec } from 'child_process'

export interface ActiveWindowInfo {
  title: string
  processName: string
}

export type AppCategory = 'ide' | 'terminal' | 'browser' | 'chat' | 'email' | 'office' | 'other'

export function getActiveWindow(): Promise<ActiveWindowInfo> {
  if (process.platform !== 'win32') {
    return Promise.resolve({ title: '', processName: '' })
  }

  return new Promise((resolve) => {
    const ps = `
      Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class W { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid); }'
      $h = [W]::GetForegroundWindow()
      $pid = 0
      [W]::GetWindowThreadProcessId($h, [ref]$pid) | Out-Null
      $p = Get-Process -Id $pid -ErrorAction SilentlyContinue
      if ($p) { "$($p.ProcessName)|$($p.MainWindowTitle)" } else { "|" }
    `.replace(/\n/g, ' ')

    exec(
      `powershell -NoProfile -Command "${ps}"`,
      { timeout: 3000 },
      (err, stdout) => {
        if (err) {
          resolve({ title: '', processName: '' })
          return
        }
        const parts = stdout.trim().split('|')
        resolve({
          processName: (parts[0] || '').toLowerCase(),
          title: parts.slice(1).join('|') || ''
        })
      }
    )
  })
}

const CATEGORY_MAP: Record<string, AppCategory> = {
  // IDEs
  code: 'ide',
  'code - insiders': 'ide',
  phpstorm64: 'ide',
  idea64: 'ide',
  webstorm64: 'ide',
  pycharm64: 'ide',
  rider64: 'ide',
  goland64: 'ide',
  clion64: 'ide',
  rubymine64: 'ide',
  datagrip64: 'ide',
  devenv: 'ide', // Visual Studio
  sublime_text: 'ide',
  notepad: 'ide',
  'notepad++': 'ide',
  atom: 'ide',
  cursor: 'ide',
  zed: 'ide',

  // Terminals
  windowsterminal: 'terminal',
  cmd: 'terminal',
  powershell: 'terminal',
  pwsh: 'terminal',
  wezterm: 'terminal',
  'wezterm-gui': 'terminal',
  alacritty: 'terminal',
  hyper: 'terminal',
  conemu64: 'terminal',
  mintty: 'terminal',

  // Chat
  slack: 'chat',
  discord: 'chat',
  teams: 'chat',
  telegram: 'chat',
  whatsapp: 'chat',
  signal: 'chat',

  // Office
  winword: 'office',
  excel: 'office',
  powerpnt: 'office',
  onenote: 'office',
  outlook: 'email',
  thunderbird: 'email',
}

function detectBrowserCategory(title: string): AppCategory {
  const t = title.toLowerCase()
  if (t.includes('gmail') || t.includes('outlook') || t.includes('mail')) return 'email'
  if (t.includes('slack') || t.includes('discord') || t.includes('teams') || t.includes('messenger')) return 'chat'
  if (t.includes('github') || t.includes('gitlab') || t.includes('stackoverflow') || t.includes('codepen')) return 'ide'
  return 'browser'
}

export function categorizeWindow(info: ActiveWindowInfo): AppCategory {
  const name = info.processName

  // Direct process match
  if (CATEGORY_MAP[name]) {
    return CATEGORY_MAP[name]
  }

  // Browsers — categorize by tab title
  if (['chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi', 'arc'].includes(name)) {
    return detectBrowserCategory(info.title)
  }

  // Fuzzy matches
  if (name.includes('studio') || name.includes('code')) return 'ide'
  if (name.includes('term') || name.includes('console')) return 'terminal'

  return 'other'
}

const CATEGORY_HINTS: Record<AppCategory, string> = {
  ide: 'code, function, variable, const, import, class, component, async, await, return, API, endpoint, debug, deploy',
  terminal: 'command, git, npm, docker, ssh, sudo, cd, ls, mkdir, pip, yarn, kubectl, curl, grep',
  email: 'email, Dear, regards, Best, attachment, meeting, schedule, please, thank you, forward, reply',
  chat: '',  // natural conversational language, no hint needed
  browser: '',
  office: 'document, paragraph, table, chart, slide, presentation, spreadsheet, formula',
  other: ''
}

export function buildContextHint(info: ActiveWindowInfo): string {
  const category = categorizeWindow(info)
  const categoryHint = CATEGORY_HINTS[category] || ''

  // Include window title for extra context (file name, project, tab title)
  // Truncate to avoid overly long prompts — Whisper prompt should be short
  const title = info.title.slice(0, 120)

  const parts: string[] = []
  if (title) parts.push(title)
  if (categoryHint) parts.push(categoryHint)

  return parts.join('. ')
}
