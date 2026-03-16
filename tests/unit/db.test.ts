import { describe, it, expect, beforeEach, vi } from 'vitest'
import Database from 'better-sqlite3'

// We test the DB logic directly using better-sqlite3 (works on Linux)
// without depending on Electron's app.getPath

describe('db - history', () => {
  let db: Database.Database

  beforeEach(() => {
    db = new Database(':memory:')
    db.exec(`
      CREATE TABLE IF NOT EXISTS history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      )
    `)
  })

  it('should insert and retrieve entries', () => {
    const stmt = db.prepare('INSERT INTO history (text) VALUES (?)')
    stmt.run('Hello world')
    stmt.run('Test transcription')

    const entries = db.prepare('SELECT * FROM history ORDER BY id DESC').all() as any[]
    expect(entries).toHaveLength(2)
    expect(entries[0].text).toBe('Test transcription')
    expect(entries[1].text).toBe('Hello world')
  })

  it('should delete an entry', () => {
    db.prepare('INSERT INTO history (text) VALUES (?)').run('To delete')
    const entry = db.prepare('SELECT * FROM history').get() as any
    db.prepare('DELETE FROM history WHERE id = ?').run(entry.id)

    const entries = db.prepare('SELECT * FROM history').all()
    expect(entries).toHaveLength(0)
  })

  it('should clear all entries', () => {
    db.prepare('INSERT INTO history (text) VALUES (?)').run('One')
    db.prepare('INSERT INTO history (text) VALUES (?)').run('Two')
    db.prepare('DELETE FROM history').run()

    const entries = db.prepare('SELECT * FROM history').all()
    expect(entries).toHaveLength(0)
  })
})
