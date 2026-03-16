<script setup lang="ts">
import { ref, toRaw, onMounted, onBeforeUnmount, computed, watch } from 'vue'
import { NInput, NSelect, useMessage } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { WHISPER_LANGUAGES } from '../languages'
import { UI_LANGUAGE_OPTIONS } from '../i18n'
import HotkeyRecorder from './HotkeyRecorder.vue'

const emit = defineEmits<{ complete: [] }>()
const { t, locale } = useI18n()
const message = useMessage()

const hotkey = ref('Ctrl+Win')
const microphoneId = ref('default')
const languages = ref<string[]>(['en', 'pl'])
const primaryLanguage = ref('pl')
const apiKey = ref('')
const uiLanguage = ref('en')
const saving = ref(false)
const devices = ref<Array<{ label: string; value: string }>>([])
const micLevel = ref(0)
let micStream: MediaStream | null = null
let audioCtx: AudioContext | null = null
let analyserInterval: ReturnType<typeof setInterval> | null = null

const defaultDevices = computed(() => [
  { label: t('defaultMicrophone'), value: 'default' }
])

const deviceOptions = computed(() => {
  if (devices.value.length > 0) return devices.value
  return defaultDevices.value
})

const languageOptions = WHISPER_LANGUAGES.map((l) => ({
  label: l.label,
  value: l.value
}))

onMounted(async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((t) => t.stop())
  } catch {
    // user denied
  }

  try {
    const mediaDevices = await navigator.mediaDevices.enumerateDevices()
    const audioInputs = mediaDevices.filter((d) => d.kind === 'audioinput')
    if (audioInputs.length > 0) {
      devices.value = audioInputs.map((d) => ({
        label: d.label || t('microphoneFallback', { id: d.deviceId.slice(0, 8) }),
        value: d.deviceId
      }))
      if (!microphoneId.value || microphoneId.value === 'default') {
        microphoneId.value = devices.value[0].value
      }
    }
    startMicMonitor(microphoneId.value)
  } catch {
    // keep default
  }
})

async function startMicMonitor(deviceId: string) {
  stopMicMonitor()
  try {
    const constraints: MediaStreamConstraints = {
      audio: deviceId && deviceId !== 'default'
        ? { deviceId: { exact: deviceId } }
        : true
    }
    micStream = await navigator.mediaDevices.getUserMedia(constraints)
    audioCtx = new AudioContext()
    const source = audioCtx.createMediaStreamSource(micStream)
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 256
    source.connect(analyser)
    const data = new Uint8Array(analyser.frequencyBinCount)

    analyserInterval = setInterval(() => {
      analyser.getByteFrequencyData(data)
      let sum = 0
      for (let i = 0; i < data.length; i++) sum += data[i]
      micLevel.value = Math.min(100, (sum / data.length / 255) * 400)
    }, 50)
  } catch {
    micLevel.value = 0
  }
}

function stopMicMonitor() {
  if (analyserInterval) { clearInterval(analyserInterval); analyserInterval = null }
  if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null }
  if (audioCtx) { audioCtx.close(); audioCtx = null }
  micLevel.value = 0
}

watch(microphoneId, (newId) => {
  startMicMonitor(newId)
})

onBeforeUnmount(() => {
  stopMicMonitor()
})

function onUiLanguageChange(value: string) {
  uiLanguage.value = value
  locale.value = value
}

async function save() {
  if (!apiKey.value.trim()) {
    message.warning(t('provideApiKey'))
    return
  }
  if (languages.value.length === 0) {
    message.warning(t('selectAtLeastOneLanguage'))
    return
  }
  if (!primaryLanguage.value) {
    message.warning(t('selectPrimaryLanguage'))
    return
  }
  saving.value = true
  try {
    const validation = await window.api.validateApiKey(apiKey.value.trim())
    if (!validation.valid) {
      message.error(validation.error || t('invalidApiKey'))
      return
    }

    await window.api.saveConfig({
      hotkey: hotkey.value,
      microphoneId: microphoneId.value,
      languages: [...toRaw(languages.value)],
      primaryLanguage: primaryLanguage.value,
      onboardingDone: true,
      uiLanguage: uiLanguage.value
    })
    await window.api.saveApiKey(apiKey.value.trim())
    emit('complete')
  } catch (err) {
    console.error('Save error:', err)
    message.error(t('saveError', { error: String(err) }))
  } finally {
    saving.value = false
  }
}

async function importSettings() {
  await window.api.importSettings()
}

function openGroqConsole() {
  window.api.openExternal('https://console.groq.com/keys')
}
</script>

<template>
  <div class="onboarding-screen">
    <!-- Header -->
    <div class="onboarding-header">
      <div class="onboarding-icon">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3Z" fill="white" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke="white" stroke-width="2" stroke-linecap="round" />
          <line x1="12" y1="19" x2="12" y2="23" stroke="white" stroke-width="2" stroke-linecap="round" />
          <line x1="8" y1="23" x2="16" y2="23" stroke="white" stroke-width="2" stroke-linecap="round" />
        </svg>
      </div>
      <h1 class="onboarding-title">{{ t('onboardingTitle') }}</h1>
      <p class="onboarding-subtitle">{{ t('onboardingSubtitle') }}</p>
      <button class="import-link" @click="importSettings">{{ t('importExistingSettings') }}</button>
    </div>

    <div class="onboarding-body">
      <!-- INTERFACE -->
      <div class="section">
        <div class="section-header section-purple">{{ t('sectionInterface') }}</div>
        <div class="setting-card">
          <div class="setting-label" style="margin-bottom: 8px">{{ t('appLanguageLabel') }}</div>
          <NSelect
            :value="uiLanguage"
            :options="UI_LANGUAGE_OPTIONS"
            size="small"
            class="custom-select"
            @update:value="onUiLanguageChange"
          />
        </div>
      </div>

      <!-- RECORDING -->
      <div class="section">
        <div class="section-header section-green">{{ t('sectionRecording') }}</div>

        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">{{ t('activationHotkeyLabel') }}</div>
              <div class="setting-desc">{{ t('activationHotkeyDescription') }}</div>
            </div>
            <HotkeyRecorder v-model="hotkey" />
          </div>
        </div>

        <div class="setting-card">
          <div class="setting-label" style="margin-bottom: 8px">{{ t('microphoneInputLabel') }}</div>
          <NSelect
            v-model:value="microphoneId"
            :options="deviceOptions"
            size="small"
            class="custom-select"
          />
          <div class="mic-level-container">
            <div class="mic-level-bar" :style="{ width: micLevel + '%' }" />
          </div>
        </div>
      </div>

      <!-- TRANSCRIPTION -->
      <div class="section">
        <div class="section-header section-blue">{{ t('sectionTranscription') }}</div>

        <div class="setting-card">
          <div class="setting-label" style="margin-bottom: 8px">{{ t('spokenLanguagesLabel') }}</div>
          <NSelect
            v-model:value="languages"
            :options="languageOptions"
            multiple
            filterable
            size="small"
            class="custom-select"
            :placeholder="t('spokenLanguagesPlaceholder')"
          />
        </div>

        <div class="setting-card">
          <div class="setting-label" style="margin-bottom: 8px">{{ t('primaryLanguageSettingLabel') }}</div>
          <NSelect
            v-model:value="primaryLanguage"
            :options="languageOptions"
            filterable
            size="small"
            class="custom-select"
            :placeholder="t('primaryLanguagePlaceholder')"
          />
        </div>
      </div>

      <!-- ACCOUNT & API -->
      <div class="section">
        <div class="section-header section-amber">{{ t('sectionAccountApi') }}</div>

        <div class="setting-card">
          <div class="setting-row" style="margin-bottom: 8px">
            <div class="setting-label">{{ t('groqApiKeyLabel') }}</div>
            <a class="api-key-link" href="#" @click.prevent="openGroqConsole">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" /><line x1="12" y1="16" x2="12" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round" /><circle cx="12" cy="8" r="1" fill="currentColor" /></svg>
              {{ t('getApiKey') }}
            </a>
          </div>
          <NInput
            v-model:value="apiKey"
            type="password"
            show-password-on="click"
            placeholder="gsk_..."
            size="small"
            class="custom-input"
          />
          <div class="setting-hint">{{ t('apiKeyEncryptedHint') }}</div>
        </div>
      </div>

      <!-- Save button -->
      <button
        class="save-button"
        :disabled="saving"
        @click="save"
      >
        <span v-if="saving" class="spinner" />
        {{ t('saveAndStart') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.onboarding-screen {
  min-height: 100vh;
  background: #0f0a1e;
}

/* Header */
.onboarding-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 20px 24px;
}

.onboarding-icon {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 24px rgba(124, 58, 237, 0.4);
  margin-bottom: 16px;
}

.onboarding-title {
  font-size: 22px;
  font-weight: 700;
  color: #ffffff;
  margin: 0 0 6px;
}

.onboarding-subtitle {
  font-size: 13px;
  color: #7c6f9b;
  margin: 0;
}

.api-key-link {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #fbbf24;
  text-decoration: none;
  cursor: pointer;
  transition: color 0.15s;
  flex-shrink: 0;
}

.api-key-link:hover {
  color: #fcd34d;
}

.import-link {
  margin-top: 12px;
  background: none;
  border: 1px solid rgba(124, 58, 237, 0.3);
  color: #a78bfa;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  padding: 6px 16px;
  border-radius: 20px;
  transition: all 0.15s;
}

.import-link:hover {
  background: rgba(124, 58, 237, 0.1);
  border-color: rgba(124, 58, 237, 0.5);
}

/* Body */
.onboarding-body {
  padding: 0 20px 30px;
}

/* Sections */
.section {
  margin-bottom: 24px;
}

.section-header {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  margin-bottom: 10px;
  padding-left: 4px;
  display: flex;
  align-items: center;
}

.section-purple { color: #a78bfa; }
.section-green { color: #34d399; }
.section-blue { color: #60a5fa; }
.section-amber { color: #fbbf24; }

/* Setting cards */
.setting-card {
  background: #1a1028;
  border: 1px solid rgba(124, 58, 237, 0.1);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 8px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.setting-label {
  font-size: 13px;
  font-weight: 500;
  color: #e2e0eb;
}

.setting-desc {
  font-size: 11px;
  color: #6b6088;
  margin-top: 2px;
  line-height: 1.3;
}

.setting-hint {
  font-size: 11px;
  color: #6b6088;
  margin-top: 8px;
}

/* Save button */
.save-button {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
  color: white;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: opacity 0.2s;
  margin-top: 8px;
}

.save-button:hover {
  opacity: 0.9;
}

.save-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Custom naive-ui overrides */
:deep(.n-base-selection) {
  --n-border: 1px solid rgba(124, 58, 237, 0.2) !important;
  --n-border-hover: 1px solid rgba(124, 58, 237, 0.4) !important;
  --n-border-active: 1px solid #7c3aed !important;
  --n-border-focus: 1px solid #7c3aed !important;
  --n-color: #1e1433 !important;
  --n-color-active: #1e1433 !important;
  border-radius: 10px !important;
}

:deep(.n-input) {
  --n-border: 1px solid rgba(124, 58, 237, 0.2) !important;
  --n-border-hover: 1px solid rgba(124, 58, 237, 0.4) !important;
  --n-border-focus: 1px solid #7c3aed !important;
  --n-color: #1e1433 !important;
  --n-color-focus: #1e1433 !important;
  --n-caret-color: #a78bfa !important;
  border-radius: 10px !important;
}

:deep(.n-tag) {
  border-radius: 12px !important;
}

:deep(.n-base-selection .n-base-selection-input) {
  caret-color: #a78bfa !important;
}

/* Mic level bar */
.mic-level-container {
  margin-top: 10px;
  height: 4px;
  background: #2d2345;
  border-radius: 2px;
  overflow: hidden;
}

.mic-level-bar {
  height: 100%;
  background: linear-gradient(90deg, #34d399, #7c3aed);
  border-radius: 2px;
  transition: width 0.08s ease-out;
  min-width: 0;
}
</style>
