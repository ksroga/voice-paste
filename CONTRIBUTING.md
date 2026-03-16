# Contributing to VoicePaste

Thanks for your interest in contributing! Here's how to get started.

## Reporting bugs

- Check [existing issues](https://github.com/ksroga/voice-paste/issues) first
- Include your OS version, VoicePaste version, and steps to reproduce
- Attach console logs if possible (`Ctrl+Shift+I` in the app window)

## Suggesting features

Open an issue with the `feature` label describing:
- What you want to achieve
- Why existing functionality doesn't cover it
- Any implementation ideas you have

## Development workflow

1. Fork and clone the repository
2. `npm install` then `npm run rebuild:electron` (on Windows)
3. `npm run dev` to start in development mode
4. Make your changes
5. Run `npm run lint && npm run typecheck && npm run test:unit`
6. Commit and open a PR

## Code style

- TypeScript for all source files
- Vue 3 `<script setup>` for components
- Use `vue-i18n` `t('key')` for all user-facing strings — add keys to **all 8 locale files**
- Scoped CSS in Vue components
- Keep it simple — no over-engineering

## Translations

To add or improve translations:
1. Edit files in `src/renderer/src/i18n/locales/`
2. Every key must exist in all 8 locale files (en, pl, de, es, fr, zh, ja, pt)
3. English (`en.ts`) is the fallback — keep it complete

## Commit messages

- Use present tense: "Add feature" not "Added feature"
- Keep the first line under 70 characters
- Reference issues: "Fix #123: hotkey not releasing on Windows"
