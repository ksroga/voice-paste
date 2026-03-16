<script setup lang="ts">
import { ref, onMounted } from 'vue'
import {
  NButton, NSpin, NPopconfirm, NModal
} from 'naive-ui'
import { useI18n } from 'vue-i18n'

interface HistoryEntry {
  id: number
  text: string
  created_at: string
  meta: string | null
}

interface TranscriptionMeta {
  model: string
  requestLanguage: string | null
  detectedLanguage: string | null
  prompt: string | null
  audioDurationSec: number | null
  audioSizeBytes: number
  processingTimeMs: number
  retried: boolean
}

const PAGE_SIZE = 20

const { t, locale } = useI18n()
const emit = defineEmits<{ 'open-settings': [] }>()

const entries = ref<HistoryEntry[]>([])
const isRecording = ref(false)
const isTranscribing = ref(false)
const hasMore = ref(false)
const loadingMore = ref(false)
const hotkey = ref('Ctrl + Space')
const showDetail = ref(false)
const detailEntry = ref<HistoryEntry | null>(null)
const detailMeta = ref<TranscriptionMeta | null>(null)
const copiedId = ref<number | null>(null)

onMounted(async () => {
  await loadHistory()

  try {
    const config = await window.api.getConfig()
    if (config.hotkey) {
      hotkey.value = config.hotkey.replace(/\+/g, ' + ')
    }
  } catch {
    // keep default
  }

  window.api.onTranscriptionResult(async () => {
    isTranscribing.value = false
    await loadHistory()
  })

  window.api.onTranscriptionError((data) => {
    isTranscribing.value = false
    console.error('Transcription error:', data.message)
  })

  window.api.onRecordingDiscarded(() => {
    isRecording.value = false
    isTranscribing.value = false
  })

  window.api.onRecordingStart(() => {
    isRecording.value = true
  })

  window.api.onRecordingStop(() => {
    isRecording.value = false
    isTranscribing.value = true
  })
})

async function loadHistory() {
  const result = await window.api.getHistory(PAGE_SIZE + 1, 0)
  hasMore.value = result.length > PAGE_SIZE
  entries.value = result.slice(0, PAGE_SIZE)
}

async function loadMore() {
  loadingMore.value = true
  try {
    const result = await window.api.getHistory(PAGE_SIZE + 1, entries.value.length)
    hasMore.value = result.length > PAGE_SIZE
    entries.value.push(...result.slice(0, PAGE_SIZE))
  } finally {
    loadingMore.value = false
  }
}

async function copyEntry(id: number, text: string) {
  await navigator.clipboard.writeText(text)
  copiedId.value = id
  setTimeout(() => {
    if (copiedId.value === id) copiedId.value = null
  }, 1000)
}

async function openDetail(entry: HistoryEntry) {
  detailEntry.value = entry
  if (entry.meta) {
    try {
      detailMeta.value = JSON.parse(entry.meta)
    } catch {
      detailMeta.value = null
    }
  } else {
    detailMeta.value = null
  }
  showDetail.value = true
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(2)}s`
}

async function deleteEntry(id: number) {
  await window.api.deleteHistoryEntry(id)
  await loadHistory()
}

async function clearAll() {
  await window.api.clearHistory()
  await loadHistory()
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  const now = new Date()
  const localeMap: Record<string, string> = {
    en: 'en-US', pl: 'pl-PL', de: 'de-DE', es: 'es-ES',
    fr: 'fr-FR', zh: 'zh-CN', ja: 'ja-JP', pt: 'pt-BR'
  }
  const loc = localeMap[locale.value] || 'en-US'

  const isToday = d.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const isYesterday = d.toDateString() === yesterday.toDateString()

  const timeStr = d.toLocaleString(loc, { hour: '2-digit', minute: '2-digit' })

  if (isToday) return `Today, ${timeStr}`
  if (isYesterday) return `Yesterday, ${timeStr}`

  return d.toLocaleString(loc, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}
</script>

<template>
  <div class="main-screen">
    <!-- Top bar -->
    <div class="top-bar">
      <div class="top-bar-left">
        <div class="app-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3Z" fill="#7c3aed" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke="#7c3aed" stroke-width="2" stroke-linecap="round" />
            <line x1="12" y1="19" x2="12" y2="23" stroke="#7c3aed" stroke-width="2" stroke-linecap="round" />
            <line x1="8" y1="23" x2="16" y2="23" stroke="#7c3aed" stroke-width="2" stroke-linecap="round" />
          </svg>
        </div>
        <span class="app-title">{{ t('appTitle') }}</span>
      </div>
      <button class="settings-btn" @click="emit('open-settings')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" stroke="#8b83a3" stroke-width="2" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" stroke="#8b83a3" stroke-width="2" />
        </svg>
      </button>
    </div>

    <!-- Hero section -->
    <div class="hero-section">
      <div class="mic-container" :class="{ recording: isRecording, transcribing: isTranscribing }">
        <div class="mic-glow" />
        <div class="mic-circle">
          <svg v-if="!isTranscribing" width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3Z" fill="white" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke="white" stroke-width="2" stroke-linecap="round" />
            <line x1="12" y1="19" x2="12" y2="23" stroke="white" stroke-width="2" stroke-linecap="round" />
            <line x1="8" y1="23" x2="16" y2="23" stroke="white" stroke-width="2" stroke-linecap="round" />
          </svg>
          <NSpin v-else :size="32" />
        </div>
      </div>

      <div class="hero-text">
        <p v-if="isRecording" class="hero-title recording-text">{{ t('recordingActive') }}</p>
        <p v-else-if="isTranscribing" class="hero-title transcribing-text">{{ t('transcribingActive') }}</p>
        <p v-else class="hero-title">{{ t('tapHotkeyToRecord', { hotkey }) }}</p>
        <p class="hero-subtitle">{{ t('whisperPowered') }}</p>
      </div>
    </div>

    <!-- History section -->
    <div class="history-section">
      <div class="history-header">
        <span class="history-label">{{ t('recentHistory') }}</span>
        <NPopconfirm v-if="entries.length > 0" @positive-click="clearAll">
          <template #trigger>
            <button class="clear-all-btn">{{ t('clearAll') }}</button>
          </template>
          {{ t('clearHistoryConfirm') }}
        </NPopconfirm>
      </div>

      <div v-if="entries.length === 0 && !isRecording && !isTranscribing" class="empty-state">
        <p>{{ t('emptyState') }}</p>
      </div>

      <div v-if="entries.length > 0" class="history-list">
        <div
          v-for="entry in entries"
          :key="entry.id"
          class="history-entry"
          :class="{ copied: copiedId === entry.id }"
          @click="copyEntry(entry.id, entry.text)"
        >
          <div v-if="copiedId === entry.id" class="copied-badge">Copied!</div>
          <div class="entry-date">{{ formatDate(entry.created_at) }}</div>
          <div class="entry-text">{{ entry.text }}</div>
          <div class="entry-actions">
            <button class="entry-btn entry-info" @click.stop="openDetail(entry)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" /><line x1="12" y1="16" x2="12" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round" /><circle cx="12" cy="8" r="1" fill="currentColor" /></svg>
            </button>
            <button class="entry-btn entry-delete" @click.stop="deleteEntry(entry.id)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div v-if="hasMore" class="load-more">
        <NButton size="small" quaternary :loading="loadingMore" @click="loadMore">
          {{ t('loadMore') }}
        </NButton>
      </div>
    </div>

    <!-- Detail modal -->
    <NModal v-model:show="showDetail" preset="card" :title="t('detailTitle')" style="max-width: 400px; background: #1a1028; border: 1px solid rgba(124, 58, 237, 0.2); border-radius: 16px;">
      <div v-if="detailEntry" class="detail-content">
        <div class="detail-section">
          <div class="detail-label">{{ t('detailText') }}</div>
          <div class="detail-text">{{ detailEntry.text }}</div>
        </div>

        <div class="detail-section">
          <div class="detail-label">{{ t('detailDate') }}</div>
          <div class="detail-value">{{ formatDate(detailEntry.created_at) }}</div>
        </div>

        <div v-if="detailMeta" class="detail-meta">
          <div class="detail-section-header">{{ t('detailApiInfo') }}</div>

          <div class="detail-row">
            <span class="detail-key">{{ t('detailModel') }}</span>
            <span class="detail-val">{{ detailMeta.model }}</span>
          </div>
          <div v-if="detailMeta.requestLanguage" class="detail-row">
            <span class="detail-key">{{ t('detailRequestLang') }}</span>
            <span class="detail-val">{{ detailMeta.requestLanguage }}</span>
          </div>
          <div v-if="detailMeta.detectedLanguage" class="detail-row">
            <span class="detail-key">{{ t('detailDetectedLang') }}</span>
            <span class="detail-val">{{ detailMeta.detectedLanguage }}</span>
          </div>
          <div v-if="detailMeta.audioDurationSec" class="detail-row">
            <span class="detail-key">{{ t('detailAudioDuration') }}</span>
            <span class="detail-val">{{ detailMeta.audioDurationSec.toFixed(1) }}s</span>
          </div>
          <div class="detail-row">
            <span class="detail-key">{{ t('detailAudioSize') }}</span>
            <span class="detail-val">{{ formatBytes(detailMeta.audioSizeBytes) }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-key">{{ t('detailProcessingTime') }}</span>
            <span class="detail-val">{{ formatMs(detailMeta.processingTimeMs) }}</span>
          </div>
          <div v-if="detailMeta.prompt" class="detail-row">
            <span class="detail-key">{{ t('detailContextHint') }}</span>
            <span class="detail-val detail-prompt">{{ detailMeta.prompt }}</span>
          </div>
          <div v-if="detailMeta.retried" class="detail-row">
            <span class="detail-key">{{ t('detailRetried') }}</span>
            <span class="detail-val" style="color: #fbbf24">{{ t('detailYes') }}</span>
          </div>
        </div>

        <div v-else class="detail-no-meta">
          {{ t('detailNoMeta') }}
        </div>

        <div class="detail-actions">
          <button class="action-btn" @click="copyEntry(detailEntry.id, detailEntry.text); showDetail = false">{{ t('detailCopy') }}</button>
          <button class="action-btn delete" @click="deleteEntry(detailEntry.id); showDetail = false">{{ t('delete') }}</button>
        </div>

      </div>
    </NModal>
  </div>
</template>

<style scoped>
.main-screen {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #0f0a1e;
}

/* Top bar */
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
}

.top-bar-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.app-icon {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgba(124, 58, 237, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
}

.app-title {
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 0.3px;
}

.settings-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.settings-btn:hover {
  background: rgba(139, 131, 163, 0.1);
}

/* Hero section */
.hero-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 20px 36px;
}

.mic-container {
  position: relative;
  margin-bottom: 20px;
}

.mic-glow {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 100px;
  height: 100px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(124, 58, 237, 0.3) 0%, transparent 70%);
  filter: blur(10px);
  transition: all 0.3s;
}

.mic-container.recording .mic-glow {
  width: 130px;
  height: 130px;
  background: radial-gradient(circle, rgba(239, 68, 68, 0.4) 0%, transparent 70%);
  animation: glow-pulse 1.5s ease-in-out infinite;
}

.mic-container.transcribing .mic-glow {
  width: 120px;
  height: 120px;
  background: radial-gradient(circle, rgba(99, 179, 237, 0.3) 0%, transparent 70%);
  animation: glow-pulse 2s ease-in-out infinite;
}

.mic-circle {
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 24px rgba(124, 58, 237, 0.4);
  transition: all 0.3s;
}

.mic-container.recording .mic-circle {
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
  box-shadow: 0 4px 24px rgba(239, 68, 68, 0.4);
  animation: mic-pulse 1.5s ease-in-out infinite;
}

.mic-container.transcribing .mic-circle {
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
  box-shadow: 0 4px 24px rgba(59, 130, 246, 0.4);
}

@keyframes mic-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}

@keyframes glow-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.hero-text {
  text-align: center;
}

.hero-title {
  font-size: 15px;
  font-weight: 600;
  color: #ffffff;
  margin: 0 0 6px;
  line-height: 1.4;
}

.hero-title.recording-text {
  color: #ef4444;
}

.hero-title.transcribing-text {
  color: #63b3ed;
}

.hero-subtitle {
  font-size: 13px;
  color: #7c6f9b;
  margin: 0;
}

/* History section */
.history-section {
  flex: 1;
  padding: 0 20px 20px;
}

.history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.history-label {
  font-size: 11px;
  font-weight: 600;
  color: #6b6088;
  letter-spacing: 1.5px;
  text-transform: uppercase;
}

.clear-all-btn {
  background: none;
  border: none;
  color: #7c3aed;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
  font-weight: 500;
}

.clear-all-btn:hover {
  color: #a78bfa;
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: #6b6088;
  font-size: 13px;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.history-entry {
  position: relative;
  padding: 14px 16px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid rgba(124, 58, 237, 0.06);
}

.history-entry:hover {
  background: rgba(124, 58, 237, 0.06);
}

.entry-date {
  font-size: 11px;
  color: #7c3aed;
  margin-bottom: 6px;
  font-weight: 500;
}

.entry-text {
  font-size: 13px;
  color: #e2e0eb;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
  padding-right: 20px;
}

.history-entry.copied {
  background: rgba(52, 211, 153, 0.08) !important;
}

.copied-badge {
  position: absolute;
  top: 12px;
  right: 10px;
  font-size: 11px;
  font-weight: 600;
  color: #34d399;
  animation: fade-in 0.15s ease;
}

@keyframes fade-in {
  from { opacity: 0; transform: translateY(-2px); }
  to { opacity: 1; transform: translateY(0); }
}

.history-entry.copied .entry-actions {
  opacity: 0 !important;
}

.entry-actions {
  position: absolute;
  top: 12px;
  right: 10px;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s;
}

.history-entry:hover .entry-actions {
  opacity: 1;
}

.entry-btn {
  background: none;
  border: none;
  color: #4a4260;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  transition: color 0.15s;
}

.entry-info:hover {
  color: #a78bfa;
}

.entry-delete:hover {
  color: #ef4444;
}

.load-more {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}

/* Detail modal */
.detail-content {
  color: #e2e0eb;
}

.detail-section {
  margin-bottom: 16px;
}

.detail-label {
  font-size: 10px;
  font-weight: 600;
  color: #6b6088;
  letter-spacing: 1px;
  text-transform: uppercase;
  margin-bottom: 6px;
}

.detail-text {
  font-size: 14px;
  line-height: 1.6;
  color: #e2e0eb;
  word-break: break-word;
  max-height: 200px;
  overflow-y: auto;
}

.detail-value {
  font-size: 13px;
  color: #a78bfa;
}

.detail-meta {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(124, 58, 237, 0.15);
}

.detail-section-header {
  font-size: 10px;
  font-weight: 600;
  color: #6b6088;
  letter-spacing: 1px;
  text-transform: uppercase;
  margin-bottom: 10px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 5px 0;
  font-size: 12px;
}

.detail-key {
  color: #6b6088;
  flex-shrink: 0;
}

.detail-val {
  color: #e2e0eb;
  text-align: right;
  margin-left: 12px;
  word-break: break-all;
}

.detail-prompt {
  font-size: 11px;
  max-width: 200px;
  color: #7c6f9b;
}

.detail-no-meta {
  font-size: 12px;
  color: #6b6088;
  font-style: italic;
  padding: 12px 0;
}

.detail-actions {
  display: flex;
  gap: 8px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid rgba(124, 58, 237, 0.15);
}

.detail-actions .action-btn {
  flex: 1;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(124, 58, 237, 0.3);
  background: rgba(124, 58, 237, 0.1);
  color: #a78bfa;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  text-align: center;
}

.detail-actions .action-btn:hover {
  background: rgba(124, 58, 237, 0.2);
}

.detail-actions .action-btn.delete {
  border-color: rgba(248, 113, 113, 0.3);
  background: rgba(248, 113, 113, 0.1);
  color: #f87171;
}

.detail-actions .action-btn.delete:hover {
  background: rgba(248, 113, 113, 0.2);
}

/* Modal overrides */
:deep(.n-card) {
  --n-color: #1a1028 !important;
  --n-border-color: rgba(124, 58, 237, 0.2) !important;
  --n-title-text-color: #e2e0eb !important;
  --n-close-icon-color: #6b6088 !important;
  --n-close-icon-color-hover: #e2e0eb !important;
}

:deep(.n-card-header) {
  padding: 16px 20px 12px !important;
}

:deep(.n-card__content) {
  padding: 0 20px 20px !important;
}
</style>
