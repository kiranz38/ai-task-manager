import Database from 'better-sqlite3';
import path from 'path';

let db: Database.Database;

export function initDb(dbPath?: string) {
  const resolvedPath = dbPath || process.env.DB_PATH || path.join(process.cwd(), 'forge.db');
  db = new Database(resolvedPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS tales (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      taleId TEXT NOT NULL REFERENCES tales(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      assigneeName TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','needs_review','done')),
      planJson TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agent_runs (
      id TEXT PRIMARY KEY,
      jobId TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      startedAt TEXT NOT NULL DEFAULT (datetime('now')),
      endedAt TEXT,
      status TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('running','success','failed')),
      logs TEXT NOT NULL DEFAULT '',
      tokensEstimate INTEGER NOT NULL DEFAULT 0,
      prUrl TEXT,
      diff TEXT
    );

    CREATE TABLE IF NOT EXISTS quota_usage (
      date TEXT NOT NULL,
      planCount INTEGER NOT NULL DEFAULT 0,
      agentCount INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (date)
    );
  `);

  return db;
}

export function getDb(): Database.Database {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return db;
}

export function closeDb() {
  if (db) db.close();
}
