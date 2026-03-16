import Groq from 'groq-sdk'
import { getApiKey } from './config'

let client: Groq | null = null

function getClient(): Groq {
  if (!client) {
    client = new Groq({ apiKey: getApiKey() })
  }
  return client
}

export function resetClient(): void {
  client = null
}

export async function validateApiKey(apiKey: string): Promise<{ valid: boolean; error?: string }> {
  try {
    const testClient = new Groq({ apiKey })
    await testClient.models.list()
    return { valid: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    if (message.includes('401') || message.includes('Unauthorized') || message.includes('invalid')) {
      return { valid: false, error: 'Nieprawidłowy klucz API' }
    }
    return { valid: false, error: `Błąd połączenia: ${message}` }
  }
}

async function callWhisper(
  audioBuffer: Buffer,
  language?: string,
  prompt?: string
): Promise<{ text: string; detectedLanguage?: string }> {
  const groq = getClient()

  const file = new File([audioBuffer], 'recording.webm', {
    type: 'audio/webm'
  })

  const response = await groq.audio.transcriptions.create({
    file,
    model: 'whisper-large-v3-turbo',
    response_format: 'verbose_json',
    ...(language ? { language } : {}),
    ...(prompt ? { prompt } : {})
  })

  const result = response as unknown as { text: string; language?: string }
  return {
    text: result.text,
    detectedLanguage: result.language
  }
}

export async function transcribe(
  audioBuffer: Buffer,
  primaryLanguage: string,
  allLanguages: string[],
  contextHint?: string
): Promise<string> {
  // Context hint from active window (e.g. "code, function, variable, const...")
  const prompt = contextHint || undefined

  // Only one language selected → force it (most accurate for single-language speech)
  if (allLanguages.length <= 1) {
    const result = await callWhisper(audioBuffer, primaryLanguage, prompt)
    return result.text
  }

  // Multiple languages → auto-detect (best for mixed-language / code-switching)
  const result = await callWhisper(audioBuffer, undefined, prompt)

  // If detected language is one the user actually speaks → accept
  if (!result.detectedLanguage || allLanguages.includes(result.detectedLanguage)) {
    return result.text
  }

  // Detected a language the user doesn't speak → retry with forced primary language
  console.log(
    `Auto-detect returned "${result.detectedLanguage}" (not in [${allLanguages}]), retrying with "${primaryLanguage}"`
  )
  const retry = await callWhisper(audioBuffer, primaryLanguage, prompt)
  return retry.text
}
