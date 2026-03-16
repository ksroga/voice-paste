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
    try {
      const config = await window.api.getConfig()
      const constraints: MediaStreamConstraints = {
        audio: config.microphoneId && config.microphoneId !== 'default'
          ? { deviceId: { exact: config.microphoneId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      }
      const rawStream = await navigator.mediaDevices.getUserMedia(constraints)
      currentStream = rawStream

      // Process audio through Web Audio API pipeline
      const processedStream = createAudioPipeline(rawStream)

      audioChunks = []
      mediaRecorder = new MediaRecorder(processedStream, { mimeType: 'audio/webm;codecs=opus' })

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data)
      }

      mediaRecorder.onstop = async () => {
        const blob = new Blob(audioChunks, { type: 'audio/webm' })
        const buffer = await blob.arrayBuffer()
        await window.api.sendAudioData(buffer)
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

  // Recording stop
  window.api.onRecordingStop(() => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop()
    }
  })
})

function onOnboardingComplete() {
  currentView.value = 'history'
}
</script>

<template>
  <NConfigProvider :theme="darkTheme" :locale="naiveLocale" :date-locale="naiveDateLocale">
    <NMessageProvider>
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
  background: #1e1e2e;
  color: #cdd6f4;
  overflow-y: auto;
  user-select: none;
  -webkit-app-region: no-drag;
}

.app-container {
  padding: 20px 24px;
  max-width: 480px;
  margin: 0 auto;
  min-height: 100vh;
}

/* Scrollbar styling */
::-webkit-scrollbar {
  width: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: #45475a;
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover {
  background: #585b70;
}
</style>
