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

  // SettingsView
  settingsTitle: 'Settings',
  hotkeyLabel: 'Hotkey (hold to record)',
  microphoneLabel: 'Microphone',
  spokenLanguagesLabel: 'Languages you speak',
  spokenLanguagesPlaceholder: 'Select languages...',
  primaryLanguageLabel: 'Primary language (transcription)',
  primaryLanguagePlaceholder: 'Select primary language...',
  groqApiKeyLabel: 'Groq API Key',
  autoStartLabel: 'Launch at system startup',
  uiLanguageLabel: 'Interface language',
  saved: 'Saved!',
  saveError: 'Save error: {error}',
  loadSettingsError: 'Error loading settings: {error}',
  invalidApiKey: 'Invalid API key',
  defaultMicrophone: 'Default',
  microphoneFallback: 'Microphone {id}',

  // OnboardingView
  onboardingTitle: 'VoicePaste',
  onboardingSubtitle: 'Configure the app to get started.',
  provideApiKey: 'Please provide a Groq API Key',
  selectAtLeastOneLanguage: 'Select at least one language',
  selectPrimaryLanguage: 'Select a primary language',
  configSaved: 'Configuration saved!',
  saveAndStart: 'Save and start',

  // HotkeyRecorder
  clickToSet: 'Click to set',
  pressKeyCombination: 'Press key combination... (Esc = cancel)',

  // Experimental
  experimentalTitle: 'Experimental features',
  experimentalContextLabel: 'Active window context',
  experimentalContextDescription: 'Sends the active window title and app name to improve transcription accuracy (e.g. coding terms in VS Code).'
}
