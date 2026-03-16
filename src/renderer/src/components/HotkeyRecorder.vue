<script setup lang="ts">
import { ref, onBeforeUnmount, computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const listening = ref(false)
const pressedKeys = ref<Set<string>>(new Set())
const displayText = ref('')
const bestCombo = ref('')

const isMac = navigator.platform.toLowerCase().includes('mac')

const KEY_MAP: Record<string, string> = {
  Control: 'Ctrl',
  Meta: isMac ? 'Cmd' : 'Win',
  Alt: isMac ? 'Option' : 'Alt',
  ' ': 'Space',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right'
}

function formatKey(key: string): string {
  return KEY_MAP[key] || (key.length === 1 ? key.toUpperCase() : key)
}

function buildCombo(keys: Set<string>): string {
  const modifiers = ['Ctrl', 'Win', 'Alt', 'Shift']
  const sorted: string[] = []
  const rest: string[] = []

  for (const k of keys) {
    const formatted = formatKey(k)
    if (modifiers.includes(formatted)) {
      sorted.push(formatted)
    } else {
      rest.push(formatted)
    }
  }

  sorted.sort((a, b) => modifiers.indexOf(a) - modifiers.indexOf(b))
  return [...sorted, ...rest].join('+')
}

const displayCombo = computed(() => {
  if (listening.value) {
    return displayText.value || t('pressKeyCombination')
  }
  return props.modelValue || t('clickToSet')
})

const formattedPill = computed(() => {
  if (listening.value && displayText.value) {
    return displayText.value.replace(/\+/g, ' + ')
  }
  if (!listening.value && props.modelValue) {
    return props.modelValue.replace(/\+/g, ' + ')
  }
  return displayCombo.value
})

function onKeyDown(e: KeyboardEvent) {
  e.preventDefault()
  e.stopPropagation()

  if (e.key === 'Escape') {
    stopListening()
    return
  }

  pressedKeys.value.add(e.key)
  const combo = buildCombo(pressedKeys.value)
  displayText.value = combo
  // Track the "best" combo (the one with most keys pressed simultaneously)
  if (pressedKeys.value.size > bestCombo.value.split('+').filter(Boolean).length) {
    bestCombo.value = combo
  }
}

function onKeyUp(e: KeyboardEvent) {
  e.preventDefault()
  e.stopPropagation()

  pressedKeys.value.delete(e.key)

  // Update display to show remaining keys
  if (pressedKeys.value.size > 0) {
    displayText.value = buildCombo(pressedKeys.value)
    return
  }

  // All keys released — save the best combo we captured
  if (bestCombo.value) {
    emit('update:modelValue', bestCombo.value)
  }
  stopListening()
}

async function startListening() {
  // Pause global hotkey so it doesn't trigger recording while we capture keys
  await window.api.pauseHotkey()
  listening.value = true
  pressedKeys.value.clear()
  displayText.value = ''
  bestCombo.value = ''
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('keyup', onKeyUp, true)
}

async function stopListening() {
  listening.value = false
  pressedKeys.value.clear()
  displayText.value = ''
  bestCombo.value = ''
  window.removeEventListener('keydown', onKeyDown, true)
  window.removeEventListener('keyup', onKeyUp, true)
  // Resume global hotkey
  await window.api.resumeHotkey()
}

onBeforeUnmount(() => {
  stopListening()
})
</script>

<template>
  <button
    class="hotkey-pill"
    :class="{ listening }"
    @click="!listening && startListening()"
  >
    {{ formattedPill }}
  </button>
</template>

<style scoped>
.hotkey-pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.3px;
  border: 1px solid rgba(124, 58, 237, 0.3);
  background: rgba(124, 58, 237, 0.15);
  color: #a78bfa;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
}

.hotkey-pill:hover {
  background: rgba(124, 58, 237, 0.25);
  border-color: rgba(124, 58, 237, 0.5);
}

.hotkey-pill.listening {
  background: rgba(251, 191, 36, 0.15);
  border-color: rgba(251, 191, 36, 0.4);
  color: #fbbf24;
  animation: hotkey-blink 1s ease-in-out infinite;
}

@keyframes hotkey-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}
</style>
