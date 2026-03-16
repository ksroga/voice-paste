<script setup lang="ts">
import { ref, toRaw, onMounted, computed } from 'vue'
import { NInput, NSelect, NButton, NSpace, NH1, NText, NFormItem, useMessage } from 'naive-ui'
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
  } catch {
    // keep default
  }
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
    message.success(t('configSaved'))
    emit('complete')
  } catch (err) {
    console.error('Save error:', err)
    message.error(t('saveError', { error: String(err) }))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <NH1>{{ t('onboardingTitle') }}</NH1>
    <NText depth="3">{{ t('onboardingSubtitle') }}</NText>

    <NSpace vertical :size="16" style="margin-top: 24px">
      <NFormItem :label="t('uiLanguageLabel')">
        <NSelect :value="uiLanguage" :options="UI_LANGUAGE_OPTIONS" @update:value="onUiLanguageChange" />
      </NFormItem>

      <NFormItem :label="t('hotkeyLabel')">
        <HotkeyRecorder v-model="hotkey" />
      </NFormItem>

      <NFormItem :label="t('microphoneLabel')">
        <NSelect v-model:value="microphoneId" :options="deviceOptions" />
      </NFormItem>

      <NFormItem :label="t('spokenLanguagesLabel')">
        <NSelect
          v-model:value="languages"
          :options="languageOptions"
          multiple
          filterable
          :placeholder="t('spokenLanguagesPlaceholder')"
        />
      </NFormItem>

      <NFormItem :label="t('primaryLanguageLabel')">
        <NSelect
          v-model:value="primaryLanguage"
          :options="languageOptions"
          filterable
          :placeholder="t('primaryLanguagePlaceholder')"
        />
      </NFormItem>

      <NFormItem :label="t('groqApiKeyLabel')">
        <NInput
          v-model:value="apiKey"
          type="password"
          show-password-on="click"
          placeholder="gsk_..."
        />
      </NFormItem>

      <NButton type="primary" block :loading="saving" @click="save">
        {{ t('saveAndStart') }}
      </NButton>
    </NSpace>
  </div>
</template>
