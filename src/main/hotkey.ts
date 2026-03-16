import { EventEmitter } from 'events'

export interface HotkeyManager extends EventEmitter {
  start(hotkeyString: string): void
  stop(): void
  restart(hotkeyString: string): void
  pause(): void
  resume(): void
}

// Map display names (from HotkeyRecorder) to uiohook keycodes
const KEY_NAME_TO_UIOHOOK: Record<string, number> = {
  // Modifiers
  Ctrl: 29,      // UiohookKey.Ctrl
  Alt: 56,       // UiohookKey.Alt
  Shift: 42,     // UiohookKey.Shift
  Win: 3675,     // UiohookKey.Meta (left)

  // Common keys
  Space: 57,
  Tab: 15,
  Enter: 28,
  Backspace: 14,
  Delete: 3355,
  Escape: 1,
  Up: 57416,
  Down: 57424,
  Left: 57419,
  Right: 57421,

  // F-keys
  F1: 59, F2: 60, F3: 61, F4: 62, F5: 63, F6: 64,
  F7: 65, F8: 66, F9: 67, F10: 68, F11: 87, F12: 88,

  // Letters (A-Z)
  ...Object.fromEntries(
    Array.from({ length: 26 }, (_, i) => {
      const letter = String.fromCharCode(65 + i) // A=65
      // uiohook keycodes for letters: Q=16,W=17,E=18,R=19,T=20,Y=21,U=22,I=23,O=24,P=25
      // A=30,S=31,D=32,F=33,G=34,H=35,J=36,K=37,L=38
      // Z=44,X=45,C=46,V=47,B=48,N=49,M=50
      const qwerty = 'QWERTYUIOPASDFGHJKLZXCVBNM'
      const codes = [16,17,18,19,20,21,22,23,24,25,30,31,32,33,34,35,36,37,38,44,45,46,47,48,49,50]
      const idx = qwerty.indexOf(letter)
      return [letter, codes[idx]]
    })
  ),

  // Numbers 0-9
  ...Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [String(i), i === 0 ? 11 : i + 1])
  )
}

function parseHotkeyToKeycodes(hotkeyString: string): Set<number> {
  const parts = hotkeyString.split('+').map((s) => s.trim())
  const keycodes = new Set<number>()

  for (const part of parts) {
    const code = KEY_NAME_TO_UIOHOOK[part]
    if (code !== undefined) {
      keycodes.add(code)
    } else {
      console.warn(`Unknown hotkey part: "${part}"`)
    }
  }

  return keycodes
}

export function createHotkeyManager(): HotkeyManager {
  const emitter = new EventEmitter() as HotkeyManager
  let started = false
  let paused = false
  let lastHotkeyString = ''
  const keysDown = new Set<number>()
  let targetKeys = new Set<number>()
  let recording = false
  let safetyTimer: ReturnType<typeof setTimeout> | null = null

  // Safety timeout: if keyup is missed (e.g. Win key captured by OS),
  // stop recording after 60 seconds max
  const SAFETY_TIMEOUT_MS = 60_000

  let uIOhook: typeof import('uiohook-napi').uIOhook | null = null
  let onKeyDown: ((e: { keycode: number }) => void) | null = null
  let onKeyUp: ((e: { keycode: number }) => void) | null = null

  function clearSafetyTimer() {
    if (safetyTimer) {
      clearTimeout(safetyTimer)
      safetyTimer = null
    }
  }

  function startRecording() {
    if (recording || paused) return
    recording = true
    emitter.emit('recording-start')
    clearSafetyTimer()
    safetyTimer = setTimeout(() => {
      if (recording) {
        console.warn('Safety timeout: stopping recording after', SAFETY_TIMEOUT_MS, 'ms')
        stopRecording()
      }
    }, SAFETY_TIMEOUT_MS)
  }

  function stopRecording() {
    if (!recording) return
    recording = false
    clearSafetyTimer()
    emitter.emit('recording-stop')
  }

  emitter.start = (hotkeyString: string) => {
    if (started) return
    lastHotkeyString = hotkeyString

    targetKeys = parseHotkeyToKeycodes(hotkeyString)
    if (targetKeys.size === 0) {
      console.error('No valid keycodes for hotkey:', hotkeyString)
      return
    }
    console.log('Hotkey configured:', hotkeyString, '→ keycodes:', [...targetKeys])

    try {
      const mod = require('uiohook-napi')
      uIOhook = mod.uIOhook

      onKeyDown = (e: { keycode: number }) => {
        keysDown.add(e.keycode)

        const allPressed = [...targetKeys].every((k) => keysDown.has(k))
        if (allPressed && !recording) {
          startRecording()
        }
      }

      onKeyUp = (e: { keycode: number }) => {
        keysDown.delete(e.keycode)

        // Stop recording if ANY target key is released
        if (recording && targetKeys.has(e.keycode)) {
          stopRecording()
        }
      }

      uIOhook.on('keydown', onKeyDown)
      uIOhook.on('keyup', onKeyUp)
      uIOhook.start()
      started = true
    } catch (err) {
      console.error('Failed to start uiohook:', err)
    }
  }

  emitter.stop = () => {
    if (uIOhook && started) {
      if (onKeyDown) uIOhook.off('keydown', onKeyDown)
      if (onKeyUp) uIOhook.off('keyup', onKeyUp)
      uIOhook.stop()
      started = false
      recording = false
      keysDown.clear()
      clearSafetyTimer()
    }
  }

  emitter.pause = () => {
    if (recording) {
      stopRecording()
    }
    paused = true
    keysDown.clear()
    console.log('Hotkey paused')
  }

  emitter.resume = () => {
    paused = false
    keysDown.clear()
    console.log('Hotkey resumed')
  }

  emitter.restart = (hotkeyString: string) => {
    emitter.stop()
    emitter.start(hotkeyString)
  }

  return emitter
}
