import { describe, it, expect } from 'vitest'

// Replicate the prompt-building logic from groq.ts
const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English', pl: 'Polish', de: 'German', fr: 'French', ja: 'Japanese'
}

function buildTranscribeParams(primaryLanguage: string, allLanguages: string[]) {
  const otherLanguages = allLanguages.filter((l) => l !== primaryLanguage)
  let prompt: string | undefined

  if (otherLanguages.length > 0) {
    const otherNames = otherLanguages
      .map((code) => LANGUAGE_NAMES[code])
      .filter(Boolean)
      .join(', ')
    prompt = `Mixed language speech. Keep ${otherNames} words verbatim.`
  }

  return { language: primaryLanguage, prompt }
}

describe('groq - transcription params', () => {
  it('single language only → forced language, no prompt', () => {
    const p = buildTranscribeParams('pl', ['pl'])
    expect(p.language).toBe('pl')
    expect(p.prompt).toBeUndefined()
  })

  it('primary=pl, also speaks en → prompt mentions English', () => {
    const p = buildTranscribeParams('pl', ['en', 'pl'])
    expect(p.language).toBe('pl')
    expect(p.prompt).toContain('English')
    expect(p.prompt).not.toContain('Polish')
  })

  it('primary=en, also speaks pl+de → prompt mentions Polish, German', () => {
    const p = buildTranscribeParams('en', ['en', 'pl', 'de'])
    expect(p.language).toBe('en')
    expect(p.prompt).toContain('Polish')
    expect(p.prompt).toContain('German')
    expect(p.prompt).not.toContain('English')
  })

  it('primary=ja, also speaks en → prompt mentions English', () => {
    const p = buildTranscribeParams('ja', ['ja', 'en'])
    expect(p.language).toBe('ja')
    expect(p.prompt).toContain('English')
  })
})
