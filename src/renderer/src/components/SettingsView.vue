<script setup lang="ts">
import { ref, toRaw, onMounted, computed } from 'vue'
import { NInput, NSelect, NButton, NSpace, NH1, NFormItem, NSwitch, NText, NDivider, useMessage } from 'naive-ui'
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
    const config = await window.api.getConfig()
    hotkey.value = config.hotkey
    microphoneId.value = config.microphoneId
    languages.value = config.languages
    primaryLanguage.value = config.primaryLanguage
    autoStart.value = config.autoStart
    uiLanguage.value = config.uiLanguage || 'en'
    experimentalContext.value = config.experimentalContext || false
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
  } catch {
    // keep default
  }
})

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
      experimentalContext: experimentalContext.value
    })
    if (apiKey.value) {
      await window.api.saveApiKey(apiKey.value.trim())
    }
    message.success(t('saved'))
    emit('back')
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
    <NH1>{{ t('settingsTitle') }}</NH1>

    <NSpace vertical :size="16">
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

      <NFormItem :label="t('autoStartLabel')">
        <NSwitch v-model:value="autoStart" />
      </NFormItem>

      <NDivider />
      <NText strong>{{ t('experimentalTitle') }}</NText>

      <NFormItem :label="t('experimentalContextLabel')">
        <template #label>
          <div>
            {{ t('experimentalContextLabel') }}
            <br />
            <NText depth="3" style="font-size: 12px">{{ t('experimentalContextDescription') }}</NText>
          </div>
        </template>
        <NSwitch v-model:value="experimentalContext" />
      </NFormItem>

      <NSpace>
        <NButton type="primary" :loading="saving" @click="save">{{ t('save') }}</NButton>
        <NButton @click="emit('back')">{{ t('back') }}</NButton>
      </NSpace>
    </NSpace>
  </div>
</template>
