<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import { NButton } from 'naive-ui'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const listening = ref(false)
const pressedKeys = ref<Set<string>>(new Set())
const displayText = ref('')
const bestCombo = ref('')

const KEY_MAP: Record<string, string> = {
  Control: 'Ctrl',
  Meta: 'Win',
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

function startListening() {
  listening.value = true
  pressedKeys.value.clear()
  displayText.value = ''
  bestCombo.value = ''
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('keyup', onKeyUp, true)
}

function stopListening() {
  listening.value = false
  pressedKeys.value.clear()
  displayText.value = ''
  bestCombo.value = ''
  window.removeEventListener('keydown', onKeyDown, true)
  window.removeEventListener('keyup', onKeyUp, true)
}

onBeforeUnmount(() => {
  stopListening()
})
</script>

<template>
  <div class="hotkey-recorder">
    <NButton
      v-if="!listening"
      block
      secondary
      @click="startListening"
    >
      {{ props.modelValue || t('clickToSet') }}
    </NButton>
    <NButton
      v-else
      block
      type="warning"
      :focusable="false"
    >
      {{ displayText || t('pressKeyCombination') }}
    </NButton>
  </div>
</template>
