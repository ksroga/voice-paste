import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'

export interface HistoryEntry {
  id: number
  text: string
  created_at: string
}

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    const dbPath = join(app.getPath('userData'), 'history.db')
    db = new Database(dbPath)
    db.pragma('journal_mode = WAL')
    db.exec(`
      CREATE TABLE IF NOT EXISTS history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      )
    `)
  }
  return db
}

export function addEntry(text: string): HistoryEntry {
  const db = getDb()
  const stmt = db.prepare('INSERT INTO history (text) VALUES (?)')
  const result = stmt.run(text)
  return db
    .prepare('SELECT * FROM history WHERE id = ?')
    .get(result.lastInsertRowid) as HistoryEntry
}

export function getEntries(limit = 100, offset = 0): HistoryEntry[] {
  const db = getDb()
  return db
    .prepare('SELECT * FROM history ORDER BY created_at DESC LIMIT ? OFFSET ?')
    .all(limit, offset) as HistoryEntry[]
}

export function deleteEntry(id: number): void {
  getDb().prepare('DELETE FROM history WHERE id = ?').run(id)
}

export function clearHistory(): void {
  getDb().prepare('DELETE FROM history').run()
}
