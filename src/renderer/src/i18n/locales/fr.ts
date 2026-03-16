export default {
  // Common
  settings: 'Paramètres',
  save: 'Enregistrer',
  back: 'Retour',
  delete: 'Supprimer',

  // HistoryView
  recording: 'Enregistrement...',
  transcribing: 'Traitement...',
  clearHistory: "Effacer l'historique",
  clearHistoryConfirm: "Êtes-vous sûr de vouloir effacer tout l'historique ?",
  emptyState: "Aucune entrée. Maintenez le raccourci clavier pour enregistrer.",
  copiedToClipboard: 'Copié dans le presse-papiers',
  loadMore: 'Charger plus',
  transcriptionReady: 'Transcription prête et collée',
  errorPrefix: 'Erreur : {message}',

  // SettingsView
  settingsTitle: 'Paramètres',
  hotkeyLabel: "Raccourci (maintenir pour enregistrer)",
  microphoneLabel: 'Microphone',
  spokenLanguagesLabel: 'Langues que vous parlez',
  spokenLanguagesPlaceholder: 'Sélectionner les langues...',
  primaryLanguageLabel: 'Langue principale (transcription)',
  primaryLanguagePlaceholder: 'Sélectionner la langue principale...',
  groqApiKeyLabel: 'Groq API Key',
  autoStartLabel: 'Lancer au démarrage du système',
  uiLanguageLabel: "Langue de l'interface",
  saved: 'Enregistré !',
  saveError: "Erreur d'enregistrement : {error}",
  loadSettingsError: 'Erreur de chargement des paramètres : {error}',
  invalidApiKey: 'Clé API invalide',
  defaultMicrophone: 'Par défaut',
  microphoneFallback: 'Microphone {id}',

  // OnboardingView
  onboardingTitle: 'VoicePaste',
  onboardingSubtitle: "Configurez l'application pour commencer.",
  provideApiKey: 'Veuillez fournir une Groq API Key',
  selectAtLeastOneLanguage: 'Sélectionnez au moins une langue',
  selectPrimaryLanguage: 'Sélectionnez une langue principale',
  configSaved: 'Configuration enregistrée !',
  saveAndStart: 'Enregistrer et commencer',

  // HotkeyRecorder
  clickToSet: 'Cliquer pour définir',
  pressKeyCombination: 'Appuyez sur une combinaison de touches... (Échap = annuler)',
  experimentalTitle: 'Fonctions expérimentales',
  experimentalContextLabel: 'Contexte de la fenêtre active',
  experimentalContextDescription: "Envoie le titre et le nom de l'application active pour améliorer la précision de la transcription (ex. termes de code dans VS Code)."
}
