import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { seedDatabase } from './seed'

// All statements in a write are synchronous. Lock before taking the queue snapshot.
export function write<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

const schema = `
  CREATE TABLE agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    capacity INTEGER NOT NULL CHECK(capacity >= 0)
  ) STRICT;
  CREATE TABLE agent_skills (
    agentId TEXT NOT NULL REFERENCES agents(id),
    skill TEXT NOT NULL CHECK(skill IN ('api','ui','data','security')),
    PRIMARY KEY (agentId,skill)
  ) STRICT;
  CREATE TABLE requests (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 120),
    priority INTEGER NOT NULL CHECK(priority IN (1,2,3)),
    createdAt TEXT NOT NULL,
    skill TEXT NOT NULL CHECK(skill IN ('api','ui','data','security')),
    effortPoints INTEGER NOT NULL CHECK(effortPoints BETWEEN 1 AND 5),
    assignedAgentId TEXT REFERENCES agents(id),
    unassignedReason TEXT CHECK(unassignedReason IN ('no_capacity','no_matching_skill')),
    CHECK(assignedAgentId IS NULL OR unassignedReason IS NULL),
    FOREIGN KEY(assignedAgentId,skill) REFERENCES agent_skills(agentId,skill)
  ) STRICT;
`

function version(db: DatabaseSync) {
  return db.prepare('PRAGMA user_version').get()?.user_version
}

export function openDatabase(path: string) {
  mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 2500; PRAGMA foreign_keys = ON;')
    if (version(db) === 0) {
      write(db, () => {
        // A competing first request may have initialized the file while we waited.
        if (version(db) !== 0) return
        db.exec(schema)
        seedDatabase(db)
        db.exec('PRAGMA user_version = 1')
      })
    }
    if (version(db) !== 1) throw new Error('Unsupported queue database version')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

// One short-lived connection per operation keeps reloads and tests isolated.
export function withDatabase<T>(run: (db: DatabaseSync) => T) {
  const db = openDatabase(resolve(process.env.OPS_DB_PATH || '.local/queue.sqlite'))
  try {
    return run(db)
  } finally {
    db.close()
  }
}
