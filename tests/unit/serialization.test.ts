import { describe, it, expect } from 'vitest'

/**
 * Electron contextBridge uses structured clone algorithm.
 * Vue 3 reactive objects (Proxy) cannot be structured-cloned.
 * This test verifies that our toRaw() approach works correctly.
 */

function toRaw<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj))
}

describe('IPC serialization — toRaw', () => {
  it('should serialize a plain config object', () => {
    const config = {
      hotkey: 'Ctrl+Win',
      microphoneId: 'abc123',
      languages: ['en', 'pl'],
      onboardingDone: true
    }
    const result = toRaw(config)
    expect(result).toEqual(config)
    // Ensure it's a new object, not the same reference
    expect(result).not.toBe(config)
  })

  it('should serialize nested arrays (like Vue reactive arrays)', () => {
    // Simulates what Vue ref<string[]>(['en']) produces
    const languages = ['en', 'pl']
    const config = { languages }
    const result = toRaw(config)
    expect(result.languages).toEqual(['en', 'pl'])
    expect(result.languages).not.toBe(languages)
  })

  it('should handle Proxy-like objects by converting through JSON', () => {
    // Vue 3 reactive() creates a Proxy — JSON.stringify traverses it correctly
    const proxy = new Proxy({ a: 1, b: [2, 3] }, {})
    const result = toRaw(proxy)
    expect(result).toEqual({ a: 1, b: [2, 3] })
  })

  it('should handle empty/partial config', () => {
    expect(toRaw({})).toEqual({})
    expect(toRaw({ hotkey: 'Ctrl+A' })).toEqual({ hotkey: 'Ctrl+A' })
  })

  it('result should be structuredClone-safe', () => {
    const config = {
      hotkey: 'Ctrl+Win',
      microphoneId: 'default',
      languages: ['en'],
      onboardingDone: false
    }
    const raw = toRaw(config)
    // structuredClone is what Electron uses internally
    const cloned = structuredClone(raw)
    expect(cloned).toEqual(config)
  })
})
