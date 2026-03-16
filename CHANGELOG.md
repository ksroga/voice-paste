# Changelog

All notable changes to VoicePaste will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-03-16

### Added
- Push-to-talk speech-to-text with configurable global hotkey (default: Ctrl+Win)
- Groq Whisper Large v3 Turbo API integration for fast transcription
- Auto-paste transcribed text into any active application
- Multi-language support with 50+ languages and automatic language detection
- Code-switching support (mix languages naturally in one sentence)
- Real-time audio processing pipeline (high-pass filter, compressor, gain boost, noise suppression)
- Audio ducking — automatically lowers system volume while recording
- Recording overlay with live status (Recording → Transcribing → done)
- Start/stop sound effects
- Transcription history with SQLite storage and full API metadata
- History detail dialog showing model, detected language, processing time, audio duration
- Click-to-copy history entries with visual feedback
- Settings panel organized in colored sections (Interface, Recording, Transcription, Account & API, System, Experimental)
- Live microphone level indicator in settings
- Hotkey recorder with visual key combination capture
- Groq API key validation before saving
- API key encryption via Electron safeStorage
- 8 UI languages: English, Polish, German, Spanish, French, Chinese, Japanese, Portuguese
- Active window context detection (experimental) — hints AI with domain-specific terms based on active app
- Clipboard management — optionally restore previous clipboard content after pasting
- Silence/short recording detection — discards accidental hotkey presses
- System tray with localized menu
- Auto-start with system
- Settings export/import as JSON
- App reset (delete all local data and restart)
- Custom frameless window with dark purple theme
- Auto-updater via GitHub Releases
- Cross-platform support: Windows (primary), macOS, Linux
- CI/CD via GitHub Actions (lint, typecheck, test on push; build all platforms on tag)

[0.1.0]: https://github.com/ksroga/voice-paste/releases/tag/v0.1.0
