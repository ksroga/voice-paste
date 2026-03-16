import { exec } from 'child_process'

export interface ActiveWindowInfo {
  title: string
  processName: string
}

export type AppCategory = 'ide' | 'terminal' | 'browser' | 'chat' | 'email' | 'office' | 'other'

function getActiveWindowWindows(): Promise<ActiveWindowInfo> {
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

function getActiveWindowMac(): Promise<ActiveWindowInfo> {
  return new Promise((resolve) => {
    const script = `
      tell application "System Events"
        set frontApp to first application process whose frontmost is true
        set appName to name of frontApp
        set winTitle to ""
        try
          set winTitle to name of front window of frontApp
        end try
        return appName & "|" & winTitle
      end tell
    `
    exec(
      `osascript -e '${script.replace(/'/g, "'\\''")}'`,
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

function getActiveWindowLinux(): Promise<ActiveWindowInfo> {
  return new Promise((resolve) => {
    // Get window title via xdotool, then get process name via /proc
    exec(
      `xdotool getactivewindow getwindowname 2>/dev/null && xdotool getactivewindow getwindowpid 2>/dev/null`,
      { timeout: 3000 },
      (err, stdout) => {
        if (err) {
          resolve({ title: '', processName: '' })
          return
        }
        const lines = stdout.trim().split('\n')
        const title = lines[0] || ''
        const pid = lines[1]?.trim()

        if (pid && /^\d+$/.test(pid)) {
          exec(`cat /proc/${pid}/comm 2>/dev/null`, { timeout: 1000 }, (_e, pname) => {
            resolve({
              processName: (pname || '').trim().toLowerCase(),
              title
            })
          })
        } else {
          resolve({ title, processName: '' })
        }
      }
    )
  })
}

export function getActiveWindow(): Promise<ActiveWindowInfo> {
  const platform = process.platform
  if (platform === 'win32') return getActiveWindowWindows()
  if (platform === 'darwin') return getActiveWindowMac()
  return getActiveWindowLinux()
}

const CATEGORY_MAP: Record<string, AppCategory> = {
  // IDEs
  code: 'ide',
  'code - insiders': 'ide',
  phpstorm64: 'ide',
  phpstorm: 'ide',
  idea64: 'ide',
  idea: 'ide',
  webstorm64: 'ide',
  webstorm: 'ide',
  pycharm64: 'ide',
  pycharm: 'ide',
  rider64: 'ide',
  goland64: 'ide',
  clion64: 'ide',
  rubymine64: 'ide',
  datagrip64: 'ide',
  devenv: 'ide',
  sublime_text: 'ide',
  notepad: 'ide',
  'notepad++': 'ide',
  atom: 'ide',
  cursor: 'ide',
  zed: 'ide',
  vim: 'ide',
  nvim: 'ide',
  emacs: 'ide',
  xcode: 'ide',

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
  terminal: 'terminal',
  iterm2: 'terminal',
  kitty: 'terminal',
  'gnome-terminal': 'terminal',
  konsole: 'terminal',
  tilix: 'terminal',

  // Chat
  slack: 'chat',
  discord: 'chat',
  teams: 'chat',
  telegram: 'chat',
  'telegram-desktop': 'chat',

  whatsapp: 'chat',
  signal: 'chat',

  // Office
  winword: 'office',
  excel: 'office',
  powerpnt: 'office',
  onenote: 'office',
  'libreoffice': 'office',
  'soffice': 'office',
  outlook: 'email',
  thunderbird: 'email',
  mail: 'email',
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

  if (CATEGORY_MAP[name]) {
    return CATEGORY_MAP[name]
  }

  // Browsers — categorize by tab title
  if (['chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi', 'arc', 'safari', 'chromium'].includes(name)) {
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
  chat: '',
  browser: '',
  office: 'document, paragraph, table, chart, slide, presentation, spreadsheet, formula',
  other: ''
}

export function buildContextHint(info: ActiveWindowInfo): string {
  const category = categorizeWindow(info)
  const categoryHint = CATEGORY_HINTS[category] || ''

  const title = info.title.slice(0, 120)

  const parts: string[] = []
  if (title) parts.push(title)
  if (categoryHint) parts.push(categoryHint)

  return parts.join('. ')
}
