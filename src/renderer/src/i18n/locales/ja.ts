export default {
  // Common
  settings: '設定',
  save: '保存',
  back: '戻る',
  delete: '削除',

  // HistoryView
  recording: '録音中...',
  transcribing: '処理中...',
  clearHistory: '履歴をクリア',
  clearHistoryConfirm: 'すべての履歴を削除してもよろしいですか？',
  emptyState: 'エントリがありません。ホットキーを押し続けて録音してください。',
  copiedToClipboard: 'クリップボードにコピーしました',
  loadMore: 'もっと読み込む',
  transcriptionReady: '文字起こし完了、貼り付けました',
  errorPrefix: 'エラー：{message}',

  // SettingsView
  settingsTitle: '設定',
  hotkeyLabel: 'ホットキー（長押しで録音）',
  microphoneLabel: 'マイク',
  spokenLanguagesLabel: '話す言語',
  spokenLanguagesPlaceholder: '言語を選択...',
  primaryLanguageLabel: '主言語（文字起こし）',
  primaryLanguagePlaceholder: '主言語を選択...',
  groqApiKeyLabel: 'Groq API Key',
  autoStartLabel: 'システム起動時に起動',
  uiLanguageLabel: 'インターフェース言語',
  saved: '保存しました！',
  saveError: '保存エラー：{error}',
  loadSettingsError: '設定の読み込みエラー：{error}',
  invalidApiKey: '無効なAPIキー',
  defaultMicrophone: 'デフォルト',
  microphoneFallback: 'マイク {id}',

  // OnboardingView
  onboardingTitle: 'VoicePaste',
  onboardingSubtitle: 'アプリを設定して始めましょう。',
  provideApiKey: 'Groq API Keyを入力してください',
  selectAtLeastOneLanguage: '少なくとも1つの言語を選択してください',
  selectPrimaryLanguage: '主言語を選択してください',
  configSaved: '設定を保存しました！',
  saveAndStart: '保存して開始',

  // HotkeyRecorder
  clickToSet: 'クリックして設定',
  pressKeyCombination: 'キーの組み合わせを押してください...（Esc = キャンセル）',
  experimentalTitle: '実験的機能',
  experimentalContextLabel: 'アクティブウィンドウのコンテキスト',
  experimentalContextDescription: 'アクティブなウィンドウのタイトルとアプリ名を送信して、文字起こしの精度を向上させます（例：VS Codeでのコード用語）。'
}
