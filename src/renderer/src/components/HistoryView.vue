<script setup lang="ts">
import { ref, onMounted } from 'vue'
import {
  NButton, NSpace, NH1, NText, NList, NListItem,
  NEmpty, NPopconfirm, NSpin, useMessage
} from 'naive-ui'
import { useI18n } from 'vue-i18n'

interface HistoryEntry {
  id: number
  text: string
  created_at: string
}

const PAGE_SIZE = 20

const { t, locale } = useI18n()
const emit = defineEmits<{ 'open-settings': [] }>()
const message = useMessage()
const entries = ref<HistoryEntry[]>([])
const isRecording = ref(false)
const isTranscribing = ref(false)
const hasMore = ref(false)
const loadingMore = ref(false)

onMounted(async () => {
  await loadHistory()

  window.api.onTranscriptionResult(async () => {
    isTranscribing.value = false
    await loadHistory()
    message.success(t('transcriptionReady'))
  })

  window.api.onTranscriptionError((data) => {
    isTranscribing.value = false
    message.error(t('errorPrefix', { message: data.message }))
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

async function copyEntry(text: string) {
  await navigator.clipboard.writeText(text)
  message.info(t('copiedToClipboard'))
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
  const localeMap: Record<string, string> = {
    en: 'en-US', pl: 'pl-PL', de: 'de-DE', es: 'es-ES',
    fr: 'fr-FR', zh: 'zh-CN', ja: 'ja-JP', pt: 'pt-BR'
  }
  return d.toLocaleString(localeMap[locale.value] || 'en-US', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}
</script>

<template>
  <div>
    <NSpace justify="space-between" align="center" style="margin-bottom: 16px">
      <NH1 style="margin: 0">VoicePaste</NH1>
      <NSpace align="center">
        <div v-if="isRecording" class="status-badge recording">
          <span class="pulse" /> {{ t('recording') }}
        </div>
        <div v-else-if="isTranscribing" class="status-badge transcribing">
          <NSpin :size="14" style="margin-right: 6px" /> {{ t('transcribing') }}
        </div>
        <NButton size="small" @click="emit('open-settings')">{{ t('settings') }}</NButton>
      </NSpace>
    </NSpace>

    <!-- Actions bar -->
    <NSpace v-if="entries.length > 0" justify="end" style="margin-bottom: 12px">
      <NPopconfirm @positive-click="clearAll">
        <template #trigger>
          <NButton size="tiny" type="error" secondary>{{ t('clearHistory') }}</NButton>
        </template>
        {{ t('clearHistoryConfirm') }}
      </NPopconfirm>
    </NSpace>

    <NEmpty v-if="entries.length === 0 && !isRecording && !isTranscribing" :description="t('emptyState')" style="margin-top: 48px" />

    <NList v-if="entries.length > 0" hoverable clickable style="background: transparent">
      <NListItem v-for="entry in entries" :key="entry.id" @click="copyEntry(entry.text)">
        <div class="entry">
          <NText class="entry-text">{{ entry.text }}</NText>
          <NSpace justify="space-between" align="center" style="margin-top: 6px">
            <NText depth="3" style="font-size: 12px">{{ formatDate(entry.created_at) }}</NText>
            <NButton text size="tiny" style="opacity: 0.5" @click.stop="deleteEntry(entry.id)">
              {{ t('delete') }}
            </NButton>
          </NSpace>
        </div>
      </NListItem>
    </NList>

    <NSpace v-if="hasMore" justify="center" style="margin-top: 12px">
      <NButton size="small" :loading="loadingMore" @click="loadMore">
        {{ t('loadMore') }}
      </NButton>
    </NSpace>
  </div>
</template>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 16px;
  font-size: 13px;
  font-weight: 500;
}

.status-badge.recording {
  background: rgba(239, 68, 68, 0.15);
  color: #ef4444;
}

.status-badge.transcribing {
  background: rgba(99, 179, 237, 0.15);
  color: #63b3ed;
}

.pulse {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  margin-right: 8px;
  animation: pulse-anim 1s ease-in-out infinite;
}

@keyframes pulse-anim {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.8); }
}

.entry {
  width: 100%;
}

.entry-text {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.5;
  word-break: break-word;
}
</style>
