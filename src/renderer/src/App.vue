<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { NConfigProvider, NMessageProvider, darkTheme } from 'naive-ui'
import {
  enUS, plPL, deDE, esAR, frFR, zhCN, jaJP, ptBR
} from 'naive-ui'
import {
  dateEnUS, datePlPL, dateDeDE, dateEsAR, dateFrFR, dateZhCN, dateJaJP, datePtBR
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import HistoryView from './components/HistoryView.vue'
import SettingsView from './components/SettingsView.vue'
import OnboardingView from './components/OnboardingView.vue'

const { locale } = useI18n()

const currentView = ref<'onboarding' | 'history' | 'settings'>('history')

const naiveLocaleMap: Record<string, typeof enUS> = {
  en: enUS, pl: plPL, de: deDE, es: esAR, fr: frFR, zh: zhCN, ja: jaJP, pt: ptBR
}
const naiveDateLocaleMap: Record<string, typeof dateEnUS> = {
  en: dateEnUS, pl: datePlPL, de: dateDeDE, es: dateEsAR, fr: dateFrFR, zh: dateZhCN, ja: dateJaJP, pt: datePtBR
}

const naiveLocale = computed(() => naiveLocaleMap[locale.value] || enUS)
const naiveDateLocale = computed(() => naiveDateLocaleMap[locale.value] || dateEnUS)

let mediaRecorder: MediaRecorder | null = null
let audioChunks: Blob[] = []
let audioContext: AudioContext | null = null
let currentStream: MediaStream | null = null
let recordingStartTime = 0

const MIN_RECORDING_MS = 500
const MIN_AUDIO_RMS = 0.01 // minimum RMS threshold to consider as speech

async function hasAudioContent(blob: Blob): Promise<boolean> {
  try {
    const buffer = await blob.arrayBuffer()
    const ctx = new OfflineAudioContext(1, 44100, 44100)
    const audioBuffer = await ctx.decodeAudioData(buffer)
    const data = audioBuffer.getChannelData(0)

    // Calculate RMS (root mean square) of the audio
    let sum = 0
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i]
    }
    const rms = Math.sqrt(sum / data.length)
    console.log(`Audio RMS: ${rms.toFixed(4)} (threshold: ${MIN_AUDIO_RMS})`)
    return rms > MIN_AUDIO_RMS
  } catch {
    // If we can't decode, send it anyway
    return true
  }
}

function createAudioPipeline(stream: MediaStream): MediaStream {
  audioContext = new AudioContext()
  const source = audioContext.createMediaStreamSource(stream)

  // 1. High-pass filter — cut rumble/noise below 80 Hz
  const highPass = audioContext.createBiquadFilter()
  highPass.type = 'highpass'
  highPass.frequency.value = 80

  // 2. Low-pass filter — cut hiss above 14 kHz (speech range is up to ~8kHz)
  const lowPass = audioContext.createBiquadFilter()
  lowPass.type = 'lowpass'
  lowPass.frequency.value = 14000

  // 3. Compressor — normalize dynamic range (quiet parts louder, loud parts controlled)
  const compressor = audioContext.createDynamicsCompressor()
  compressor.threshold.value = -30  // start compressing at -30 dB
  compressor.knee.value = 10
  compressor.ratio.value = 4        // 4:1 compression
  compressor.attack.value = 0.003   // fast attack (3ms)
  compressor.release.value = 0.15   // moderate release (150ms)

  // 4. Gain — boost overall volume
  const gain = audioContext.createGain()
  gain.gain.value = 2.0  // 2x amplification

  // Connect pipeline: mic → highpass → lowpass → compressor → gain → output
  source.connect(highPass)
  highPass.connect(lowPass)
  lowPass.connect(compressor)
  compressor.connect(gain)

  // Route processed audio to a new MediaStream for recording
  const destination = audioContext.createMediaStreamDestination()
  gain.connect(destination)

  return destination.stream
}

onMounted(async () => {
  const config = await window.api.getConfig()
  if (config.uiLanguage) {
    locale.value = config.uiLanguage
  }
  if (!config.onboardingDone) {
    currentView.value = 'onboarding'
  }

  window.api.onNavigate((view: string) => {
    if (view === 'settings') currentView.value = 'settings'
  })

  // Recording start: main process tells us to record
  window.api.onRecordingStart(async () => {
    recordingStartTime = Date.now()
    try {
      const config = await window.api.getConfig()
      const constraints: MediaStreamConstraints = {
        audio: config.microphoneId && config.microphoneId !== 'default'
          ? { deviceId: { exact: config.microphoneId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      }
      const rawStream = await navigator.mediaDevices.getUserMedia(constraints)
      currentStream = rawStream

      // Process audio through Web Audio API pipeline if enabled
      const recordStream = config.audioProcessing !== false
        ? createAudioPipeline(rawStream)
        : rawStream

      audioChunks = []
      mediaRecorder = new MediaRecorder(recordStream, { mimeType: 'audio/webm;codecs=opus' })

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data)
      }

      mediaRecorder.onstop = async () => {
        const recordingDuration = Date.now() - recordingStartTime
        const blob = new Blob(audioChunks, { type: 'audio/webm' })

        // Check minimum duration
        if (recordingDuration < MIN_RECORDING_MS) {
          console.log(`Recording too short (${recordingDuration}ms < ${MIN_RECORDING_MS}ms), discarding`)
          window.api.dismissOverlayWithMessage('Too short')
        }
        // Check if audio has actual speech content
        else if (!(await hasAudioContent(blob))) {
          console.log('Audio too quiet (silence detected), discarding')
          window.api.dismissOverlayWithMessage('No voice detected')
        }
        // Valid recording — send to API
        else {
          const buffer = await blob.arrayBuffer()
          await window.api.sendAudioData(buffer)
        }

        // Clean up
        currentStream?.getTracks().forEach((t) => t.stop())
        currentStream = null
        if (audioContext) {
          audioContext.close()
          audioContext = null
        }
      }

      mediaRecorder.start(100) // collect data every 100ms
    } catch (err) {
      console.error('Failed to start recording:', err)
    }
  })

  // Recording stop — add small delay to avoid cutting off speech
  window.api.onRecordingStop(() => {
    setTimeout(() => {
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop()
      }
    }, 300)
  })

  // Backup: detect keyup in renderer when window is focused
  // (uiohook sometimes misses keyup when Electron window has focus)
  let recorderActive = false
  window.api.onRecordingStart(() => { recorderActive = true })
  window.api.onRecordingStop(() => { recorderActive = false })

  window.addEventListener('keyup', (e) => {
    if (!recorderActive) return
    // If any modifier that could be part of hotkey is released, force stop
    if (e.key === 'Control' || e.key === 'Meta' || e.key === 'Alt' || e.key === 'Shift') {
      window.api.forceStopRecording()
      recorderActive = false
    }
  })
})

function onOnboardingComplete() {
  currentView.value = 'history'
}

function minimizeWindow() {
  window.api.minimizeWindow()
}

function closeWindow() {
  window.api.closeWindow()
}
</script>

<template>
  <NConfigProvider :theme="darkTheme" :locale="naiveLocale" :date-locale="naiveDateLocale">
    <NMessageProvider>
      <!-- Custom title bar -->
      <div class="title-bar">
        <div class="title-bar-drag" />
        <div class="title-bar-buttons">
          <button class="tb-btn tb-minimize" @click="minimizeWindow()">
            <svg width="12" height="12" viewBox="0 0 12 12"><rect y="5" width="12" height="2" fill="currentColor" rx="1" /></svg>
          </button>
          <button class="tb-btn tb-close" @click="closeWindow()">
            <svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
          </button>
        </div>
      </div>
      <div class="app-container">
        <OnboardingView
          v-if="currentView === 'onboarding'"
          @complete="onOnboardingComplete"
        />
        <HistoryView
          v-else-if="currentView === 'history'"
          @open-settings="currentView = 'settings'"
        />
        <SettingsView
          v-else-if="currentView === 'settings'"
          @back="currentView = 'history'"
        />
      </div>
    </NMessageProvider>
  </NConfigProvider>
</template>

<style>
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #0f0a1e;
  color: #e2e0eb;
  overflow-y: auto;
  user-select: none;
  -webkit-app-region: no-drag;
}

/* Custom title bar */
.title-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 32px;
  background: #0f0a1e;
  position: sticky;
  top: 0;
  z-index: 100;
}

.title-bar-drag {
  flex: 1;
  height: 100%;
  -webkit-app-region: drag;
}

.title-bar-buttons {
  display: flex;
  -webkit-app-region: no-drag;
}

.tb-btn {
  width: 36px;
  height: 32px;
  border: none;
  background: transparent;
  color: #6b6088;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.tb-btn:hover {
  color: #e2e0eb;
  background: rgba(255, 255, 255, 0.06);
}

.tb-close:hover {
  background: #c53030;
  color: white;
}

.app-container {
  padding: 0;
  max-width: 100%;
  margin: 0 auto;
  min-height: calc(100vh - 32px);
}

/* Scrollbar styling */
::-webkit-scrollbar {
  width: 5px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: #2d2345;
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover {
  background: #3d3155;
}

/* Override naive-ui defaults for dark purple theme */
.n-config-provider {
  background: #0f0a1e !important;
}

/* Naive UI dropdown/popover/select menu overrides */
.n-base-select-menu {
  --n-color: #1a1028 !important;
  --n-option-color-pending: #251a3a !important;
  --n-option-color-active: #2d1f4e !important;
  --n-option-text-color: #e2e0eb !important;
  --n-option-text-color-active: #a78bfa !important;
  --n-option-check-color: #7c3aed !important;
  border: 1px solid rgba(124, 58, 237, 0.2) !important;
  border-radius: 10px !important;
}

.n-base-select-menu .n-base-select-option {
  color: #e2e0eb !important;
}

.n-base-select-menu .n-base-select-option--pending {
  background: #251a3a !important;
}

.n-base-select-menu .n-base-select-option--selected {
  color: #a78bfa !important;
}

/* Popconfirm / popover overrides */
.n-popover {
  --n-color: #1a1028 !important;
  --n-text-color: #e2e0eb !important;
  border: 1px solid rgba(124, 58, 237, 0.2) !important;
}

.n-popconfirm {
  --n-color: #1a1028 !important;
  --n-text-color: #e2e0eb !important;
}

/* Popconfirm & dialog buttons */
.n-popconfirm .n-button--default-type {
  --n-color: #251a3a !important;
  --n-color-hover: #2d2345 !important;
  --n-border: 1px solid rgba(124, 58, 237, 0.3) !important;
  --n-border-hover: 1px solid rgba(124, 58, 237, 0.5) !important;
  --n-text-color: #e2e0eb !important;
  --n-text-color-hover: #ffffff !important;
}

.n-popconfirm .n-button--primary-type {
  --n-color: #7c3aed !important;
  --n-color-hover: #6d28d9 !important;
  --n-border: 1px solid #7c3aed !important;
  --n-border-hover: 1px solid #6d28d9 !important;
  --n-text-color: #ffffff !important;
  --n-text-color-hover: #ffffff !important;
}

/* Message/toast overrides */
.n-message {
  --n-color: #1a1028 !important;
  --n-text-color: #e2e0eb !important;
  --n-border: 1px solid rgba(124, 58, 237, 0.2) !important;
  border-radius: 10px !important;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4) !important;
}
</style>
