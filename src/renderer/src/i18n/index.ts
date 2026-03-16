import { createI18n } from 'vue-i18n'
import en from './locales/en'
import pl from './locales/pl'
import de from './locales/de'
import es from './locales/es'
import fr from './locales/fr'
import zh from './locales/zh'
import ja from './locales/ja'
import pt from './locales/pt'

export type MessageSchema = typeof en

const i18n = createI18n<[MessageSchema], 'en' | 'pl' | 'de' | 'es' | 'fr' | 'zh' | 'ja' | 'pt'>({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: {
    en,
    pl,
    de,
    es,
    fr,
    zh,
    ja,
    pt
  }
})

export default i18n

export const UI_LANGUAGE_OPTIONS = [
  { label: 'English', value: 'en' },
  { label: 'Polski', value: 'pl' },
  { label: 'Deutsch', value: 'de' },
  { label: 'Español', value: 'es' },
  { label: 'Français', value: 'fr' },
  { label: '中文', value: 'zh' },
  { label: '日本語', value: 'ja' },
  { label: 'Português', value: 'pt' }
]
