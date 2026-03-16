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

export interface TranscriptionMeta {
  model: string
  requestLanguage: string | null
  detectedLanguage: string | null
  prompt: string | null
  audioDurationSec: number | null
  audioSizeBytes: number
  processingTimeMs: number
  retried: boolean
}

export interface TranscriptionResult {
  text: string
  meta: TranscriptionMeta
}

interface WhisperResult {
  text: string
  detectedLanguage?: string
  durationSec?: number
}

async function callWhisper(
  audioBuffer: Buffer,
  language?: string,
  prompt?: string
): Promise<WhisperResult> {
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

  const result = response as unknown as { text: string; language?: string; duration?: number }
  return {
    text: result.text,
    detectedLanguage: result.language,
    durationSec: result.duration
  }
}

export async function transcribe(
  audioBuffer: Buffer,
  primaryLanguage: string,
  allLanguages: string[],
  contextHint?: string
): Promise<TranscriptionResult> {
  const prompt = contextHint || undefined
  const startTime = Date.now()
  const model = 'whisper-large-v3-turbo'
  let retried = false

  // Only one language selected → force it
  if (allLanguages.length <= 1) {
    const result = await callWhisper(audioBuffer, primaryLanguage, prompt)
    return {
      text: result.text,
      meta: {
        model,
        requestLanguage: primaryLanguage,
        detectedLanguage: result.detectedLanguage || null,
        prompt: prompt || null,
        audioDurationSec: result.durationSec || null,
        audioSizeBytes: audioBuffer.length,
        processingTimeMs: Date.now() - startTime,
        retried: false
      }
    }
  }

  // Multiple languages → auto-detect
  const result = await callWhisper(audioBuffer, undefined, prompt)

  if (!result.detectedLanguage || allLanguages.includes(result.detectedLanguage)) {
    return {
      text: result.text,
      meta: {
        model,
        requestLanguage: null,
        detectedLanguage: result.detectedLanguage || null,
        prompt: prompt || null,
        audioDurationSec: result.durationSec || null,
        audioSizeBytes: audioBuffer.length,
        processingTimeMs: Date.now() - startTime,
        retried: false
      }
    }
  }

  // Retry with forced primary language
  console.log(
    `Auto-detect returned "${result.detectedLanguage}" (not in [${allLanguages}]), retrying with "${primaryLanguage}"`
  )
  retried = true
  const retry = await callWhisper(audioBuffer, primaryLanguage, prompt)
  return {
    text: retry.text,
    meta: {
      model,
      requestLanguage: primaryLanguage,
      detectedLanguage: result.detectedLanguage || null,
      prompt: prompt || null,
      audioDurationSec: retry.durationSec || null,
      audioSizeBytes: audioBuffer.length,
      processingTimeMs: Date.now() - startTime,
      retried
    }
  }
}
