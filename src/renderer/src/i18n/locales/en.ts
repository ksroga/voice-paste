export default {
  // Common
  settings: 'Settings',
  save: 'Save',
  back: 'Back',
  delete: 'Delete',

  // HistoryView
  recording: 'Recording...',
  transcribing: 'Processing...',
  clearHistory: 'Clear history',
  clearHistoryConfirm: 'Are you sure you want to clear all history?',
  emptyState: 'No entries. Hold the hotkey to record.',
  copiedToClipboard: 'Copied to clipboard',
  loadMore: 'Load more',
  transcriptionReady: 'Transcription ready and pasted',
  errorPrefix: 'Error: {message}',

  // Main screen
  appTitle: 'VoicePaste',
  tapHotkeyToRecord: 'Tap {hotkey} to start recording',
  whisperPowered: 'Your voice, instantly transcribed.',
  recentHistory: 'RECENT HISTORY',
  clearAll: 'Clear all',
  recordingActive: 'Recording... Release to stop',
  transcribingActive: 'Transcribing your speech...',

  // SettingsView
  settingsTitle: 'Settings',
  hotkeyLabel: 'Hotkey (hold to record)',
  microphoneLabel: 'Microphone',
  spokenLanguagesLabel: 'Languages you speak',
  spokenLanguagesPlaceholder: 'Select languages...',
  primaryLanguageLabel: 'Primary language (transcription)',
  primaryLanguagePlaceholder: 'Select primary language...',
  groqApiKeyLabel: 'Groq API Key',
  getApiKey: 'Get API key',
  autoStartLabel: 'Launch at system startup',
  uiLanguageLabel: 'Interface language',
  saved: 'Saved!',
  saveError: 'Save error: {error}',
  loadSettingsError: 'Error loading settings: {error}',
  invalidApiKey: 'Invalid API key',
  defaultMicrophone: 'Default',
  microphoneFallback: 'Microphone {id}',

  // Settings sections
  sectionInterface: 'INTERFACE',
  sectionRecording: 'RECORDING',
  sectionTranscription: 'TRANSCRIPTION',
  sectionAccountApi: 'ACCOUNT & API',
  sectionSystem: 'SYSTEM',
  sectionExperimental: 'EXPERIMENTAL',

  // Settings labels (new)
  appLanguageLabel: 'App Language',
  darkModeLabel: 'Dark Mode',
  darkModeDescription: 'Indigo accent theme',
  activationHotkeyLabel: 'Activation Hotkey',
  activationHotkeyDescription: 'Global keyboard trigger',
  microphoneInputLabel: 'Microphone Input',
  audioProcessingLabel: 'Audio enhancement',
  audioProcessingDescription: 'Boost volume, compress dynamics, and filter noise. Disable if you experience lag.',
  primaryLanguageSettingLabel: 'Primary Language',
  multiLanguageLabel: 'Multi-language Support',
  multiLanguageDescription: 'Enable codeswitching detection',
  apiKeyEncryptedHint: 'Your key is encrypted and stored locally',
  launchAtStartupLabel: 'Launch at startup',
  keepClipboardLabel: 'Keep text in clipboard',
  keepClipboardDescription: 'Leave transcribed text in clipboard after pasting. When off, clipboard is restored to its previous content.',
  exportImportLabel: 'Settings backup',
  exportImportDescription: 'Export or import your settings as JSON.',
  exportButton: 'Export',
  importButton: 'Import',
  versionLabel: 'VoicePaste v{version}',
  openSourceNote: 'Open source transcription for the modern web.',

  // OnboardingView
  onboardingTitle: 'VoicePaste',
  onboardingSubtitle: 'Configure the app to get started.',
  provideApiKey: 'Please provide a Groq API Key',
  selectAtLeastOneLanguage: 'Select at least one language',
  selectPrimaryLanguage: 'Select a primary language',
  configSaved: 'Configuration saved!',
  saveAndStart: 'Save and start',
  importExistingSettings: 'Import existing settings',

  // Detail dialog
  detailTitle: 'Transcription Details',
  detailText: 'TRANSCRIPTION',
  detailDate: 'DATE',
  detailApiInfo: 'API DETAILS',
  detailModel: 'Model',
  detailRequestLang: 'Requested language',
  detailDetectedLang: 'Detected language',
  detailAudioDuration: 'Audio duration',
  detailAudioSize: 'Audio size',
  detailProcessingTime: 'Processing time',
  detailContextHint: 'Context hint',
  detailRetried: 'Language retry',
  detailYes: 'Yes',
  detailCopy: 'Copy text',
  detailNoMeta: 'No API metadata available for this entry.',

  // HotkeyRecorder
  clickToSet: 'Click to set',
  pressKeyCombination: 'Press key combination... (Esc = cancel)',

  // Experimental
  experimentalTitle: 'Experimental features',
  experimentalContextLabel: 'Active window context',
  experimentalContextDescription: 'Improve accuracy by allowing the app to see the title of your active window to understand conversation context.',

  // Danger zone
  sectionDangerZone: 'DANGER ZONE',
  resetAppLabel: 'Reset application',
  resetAppDescription: 'Delete all local data (settings, history, API key) and restart the app from scratch.',
  resetAppButton: 'Reset',
  resetAppConfirm: 'This will permanently delete all your data and restart the app. Are you sure?',
  resetConfirmButton: 'Yes, reset everything'
}
