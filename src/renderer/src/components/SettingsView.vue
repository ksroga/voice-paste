<script setup lang="ts">
import { ref, toRaw, onMounted, onBeforeUnmount, computed, watch } from 'vue'
import { NSelect, NSwitch, NInput, NPopconfirm, useMessage } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { WHISPER_LANGUAGES } from '../languages'
import { UI_LANGUAGE_OPTIONS } from '../i18n'
import HotkeyRecorder from './HotkeyRecorder.vue'

const emit = defineEmits<{ back: [] }>()
const { t, locale } = useI18n()
const message = useMessage()

const hotkey = ref('')
const microphoneId = ref('')
const languages = ref<string[]>([])
const primaryLanguage = ref('')
const apiKey = ref('')
const autoStart = ref(true)
const uiLanguage = ref('en')
const experimentalContext = ref(false)
const keepClipboard = ref(false)
const audioProcessing = ref(true)
const saving = ref(false)
const devices = ref<Array<{ label: string; value: string }>>([])
const darkMode = ref(true)
const multiLanguage = ref(false)
const micLevel = ref(0)
let micStream: MediaStream | null = null
let audioCtx: AudioContext | null = null
let analyserInterval: ReturnType<typeof setInterval> | null = null

const appVersion = '0.1.0'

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
    const config = await window.api.getConfig()
    hotkey.value = config.hotkey
    microphoneId.value = config.microphoneId
    languages.value = config.languages
    primaryLanguage.value = config.primaryLanguage
    autoStart.value = config.autoStart
    uiLanguage.value = config.uiLanguage || 'en'
    experimentalContext.value = config.experimentalContext || false
    keepClipboard.value = config.keepClipboard || false
    audioProcessing.value = config.audioProcessing !== false
    multiLanguage.value = config.languages.length > 1
  } catch (err) {
    message.error(t('loadSettingsError', { error: String(err) }))
  }

  try {
    const key = await window.api.getApiKey()
    apiKey.value = key
  } catch {
    // no key saved
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((t) => t.stop())

    const mediaDevices = await navigator.mediaDevices.enumerateDevices()
    const audioInputs = mediaDevices.filter((d) => d.kind === 'audioinput')
    if (audioInputs.length > 0) {
      devices.value = audioInputs.map((d) => ({
        label: d.label || t('microphoneFallback', { id: d.deviceId.slice(0, 8) }),
        value: d.deviceId
      }))
    }
    startMicMonitor(microphoneId.value)
  } catch {
    // keep default
  }
})

watch(microphoneId, (newId) => {
  startMicMonitor(newId)
})

onBeforeUnmount(() => {
  stopMicMonitor()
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

function onUiLanguageChange(value: string) {
  uiLanguage.value = value
  locale.value = value
}

async function save() {
  saving.value = true
  try {
    if (apiKey.value) {
      const validation = await window.api.validateApiKey(apiKey.value.trim())
      if (!validation.valid) {
        message.error(validation.error || t('invalidApiKey'))
        return
      }
    }

    await window.api.saveConfig({
      hotkey: hotkey.value,
      microphoneId: microphoneId.value,
      languages: [...toRaw(languages.value)],
      primaryLanguage: primaryLanguage.value,
      autoStart: autoStart.value,
      uiLanguage: uiLanguage.value,
      experimentalContext: experimentalContext.value,
      keepClipboard: keepClipboard.value,
      audioProcessing: audioProcessing.value
    })
    if (apiKey.value) {
      await window.api.saveApiKey(apiKey.value.trim())
    }
    emit('back')
  } catch (err) {
    console.error('Save error:', err)
    message.error(t('saveError', { error: String(err) }))
  } finally {
    saving.value = false
  }
}

async function resetApp() {
  await window.api.resetApp()
}

async function exportSettings() {
  await window.api.exportSettings()
}

async function importSettings() {
  await window.api.importSettings()
}

function openGroqConsole() {
  window.api.openExternal('https://console.groq.com/keys')
}
</script>

<template>
  <div class="settings-screen">
    <!-- Top bar -->
    <div class="settings-top-bar">
      <button class="back-btn" @click="emit('back')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M19 12H5M5 12l7 7M5 12l7-7" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      <h1 class="settings-title">{{ t('settingsTitle') }}</h1>
      <button class="save-btn" :disabled="saving" @click="save">
        {{ t('save') }}
      </button>
    </div>

    <div class="settings-body">
      <!-- INTERFACE section -->
      <div class="section">
        <div class="section-header section-purple">{{ t('sectionInterface') }}</div>

        <div class="setting-card">
          <div class="setting-row">
            <span class="setting-label">{{ t('appLanguageLabel') }}</span>
          </div>
          <NSelect
            :value="uiLanguage"
            :options="UI_LANGUAGE_OPTIONS"
            size="medium"
            class="custom-select"
            @update:value="onUiLanguageChange"
          />
        </div>

        <div class="setting-card">
          <div class="setting-row">
            <div class="setting-left">
              <span class="setting-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </span>
              <div>
                <div class="setting-label">{{ t('darkModeLabel') }}</div>
                <div class="setting-desc">{{ t('darkModeDescription') }}</div>
              </div>
            </div>
            <NSwitch v-model:value="darkMode" :disabled="true" />
          </div>
        </div>
      </div>

      <!-- RECORDING section -->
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
            size="medium"
            class="custom-select"
          />
          <div class="mic-level-container">
            <div class="mic-level-bar" :style="{ width: micLevel + '%' }" />
          </div>
        </div>

        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">{{ t('audioProcessingLabel') }}</div>
              <div class="setting-desc">{{ t('audioProcessingDescription') }}</div>
            </div>
            <NSwitch v-model:value="audioProcessing" />
          </div>
        </div>
      </div>

      <!-- TRANSCRIPTION section -->
      <div class="section">
        <div class="section-header section-blue">{{ t('sectionTranscription') }}</div>

        <div class="setting-card">
          <div class="setting-label" style="margin-bottom: 8px">{{ t('primaryLanguageSettingLabel') }}</div>
          <NSelect
            v-model:value="primaryLanguage"
            :options="languageOptions"
            filterable
            size="medium"
            class="custom-select"
            :placeholder="t('primaryLanguagePlaceholder')"
          />
        </div>

        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">{{ t('multiLanguageLabel') }}</div>
              <div class="setting-desc">{{ t('multiLanguageDescription') }}</div>
            </div>
            <NSwitch v-model:value="multiLanguage" />
          </div>
        </div>

        <div v-if="multiLanguage" class="setting-card">
          <div class="setting-label" style="margin-bottom: 8px">{{ t('spokenLanguagesLabel') }}</div>
          <NSelect
            v-model:value="languages"
            :options="languageOptions"
            multiple
            filterable
            size="medium"
            class="custom-select"
            :placeholder="t('spokenLanguagesPlaceholder')"
          />
        </div>
      </div>

      <!-- ACCOUNT & API section -->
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
            size="medium"
            class="custom-input"
          />
          <div class="setting-hint">{{ t('apiKeyEncryptedHint') }}</div>
        </div>
      </div>

      <!-- SYSTEM section -->
      <div class="section">
        <div class="section-header section-gray">{{ t('sectionSystem') }}</div>

        <div class="setting-card">
          <div class="setting-row">
            <div class="setting-left">
              <span class="setting-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M22 12H2M22 12l-4-4m4 4l-4 4M2 12l4-4m-4 4l4 4" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </span>
              <span class="setting-label">{{ t('launchAtStartupLabel') }}</span>
            </div>
            <NSwitch v-model:value="autoStart" />
          </div>
        </div>

        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">{{ t('keepClipboardLabel') }}</div>
              <div class="setting-desc">{{ t('keepClipboardDescription') }}</div>
            </div>
            <NSwitch v-model:value="keepClipboard" />
          </div>
        </div>

        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">{{ t('exportImportLabel') }}</div>
              <div class="setting-desc">{{ t('exportImportDescription') }}</div>
            </div>
            <div class="btn-group">
              <button class="action-btn" @click="exportSettings">{{ t('exportButton') }}</button>
              <button class="action-btn" @click="importSettings">{{ t('importButton') }}</button>
            </div>
          </div>
        </div>
      </div>

      <!-- EXPERIMENTAL section -->
      <div class="section">
        <div class="section-header section-red">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style="margin-right: 6px"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><line x1="12" y1="9" x2="12" y2="13" stroke="currentColor" stroke-width="2" stroke-linecap="round" /><line x1="12" y1="17" x2="12.01" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
          {{ t('sectionExperimental') }}
        </div>

        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">{{ t('experimentalContextLabel') }}</div>
              <div class="setting-desc">{{ t('experimentalContextDescription') }}</div>
            </div>
            <NSwitch v-model:value="experimentalContext" />
          </div>
        </div>
      </div>

      <!-- DANGER ZONE -->
      <div class="section">
        <div class="section-header section-red">{{ t('sectionDangerZone') }}</div>
        <div class="setting-card danger-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">{{ t('resetAppLabel') }}</div>
              <div class="setting-desc">{{ t('resetAppDescription') }}</div>
            </div>
            <NPopconfirm
              :positive-text="t('resetConfirmButton')"
              :negative-text="t('back')"
              @positive-click="resetApp"
            >
              <template #trigger>
                <button class="reset-btn">{{ t('resetAppButton') }}</button>
              </template>
              {{ t('resetAppConfirm') }}
            </NPopconfirm>
          </div>
        </div>
      </div>

      <!-- Version info -->
      <div class="version-info">
        <div>{{ t('versionLabel', { version: appVersion }) }}-stable</div>
        <div class="version-sub">{{ t('openSourceNote') }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-screen {
  min-height: 100vh;
  background: #0f0a1e;
}

/* Top bar */
.settings-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  position: sticky;
  top: 0;
  background: #0f0a1e;
  z-index: 10;
}

.back-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  border-radius: 6px;
}

.back-btn:hover {
  background: rgba(255, 255, 255, 0.05);
}

.settings-title {
  font-size: 18px;
  font-weight: 700;
  color: #ffffff;
  margin: 0;
}

.save-btn {
  background: none;
  border: none;
  color: #7c3aed;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 6px;
  transition: background 0.15s;
}

.save-btn:hover {
  background: rgba(124, 58, 237, 0.1);
}

.save-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Settings body */
.settings-body {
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
.section-gray { color: #9ca3af; }
.section-red { color: #f87171; }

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

.setting-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.setting-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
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

.btn-group {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.action-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(124, 58, 237, 0.3);
  background: rgba(124, 58, 237, 0.1);
  color: #a78bfa;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.action-btn:hover {
  background: rgba(124, 58, 237, 0.2);
  border-color: rgba(124, 58, 237, 0.5);
}

.danger-card {
  border-color: rgba(248, 113, 113, 0.15) !important;
}

.reset-btn {
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.4);
  background: rgba(248, 113, 113, 0.1);
  color: #f87171;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
  flex-shrink: 0;
}

.reset-btn:hover {
  background: rgba(248, 113, 113, 0.2);
  border-color: rgba(248, 113, 113, 0.6);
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

/* Version info */
.version-info {
  text-align: center;
  padding: 24px 0 8px;
  font-size: 12px;
  color: #6b6088;
}

.version-sub {
  font-size: 11px;
  color: #4a4260;
  margin-top: 4px;
}

/* Custom naive-ui overrides */
:deep(.n-switch .n-switch__rail) {
  background-color: #2d2345 !important;
  border-radius: 14px !important;
  overflow: hidden !important;
}

:deep(.n-switch.n-switch--active .n-switch__rail) {
  background-color: #7c3aed !important;
  border-radius: 14px !important;
}

:deep(.n-switch .n-switch__button) {
  border-radius: 50% !important;
}

:deep(.n-base-selection) {
  --n-border: 1px solid rgba(124, 58, 237, 0.2) !important;
  --n-border-hover: 1px solid rgba(124, 58, 237, 0.4) !important;
  --n-border-active: 1px solid #7c3aed !important;
  --n-border-focus: 1px solid #7c3aed !important;
  --n-color: #1e1433 !important;
  --n-color-active: #1e1433 !important;
  border-radius: 10px !important;
}

:deep(.n-tag) {
  border-radius: 12px !important;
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

:deep(.n-base-selection .n-base-selection-input) {
  caret-color: #a78bfa !important;
}
</style>
