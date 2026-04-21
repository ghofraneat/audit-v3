export const SCHEMA = {
  OFFLINE_QUEUE: `
    CREATE TABLE IF NOT EXISTS offline_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint TEXT NOT NULL,
      method TEXT NOT NULL,
      body TEXT,
      token TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      synced INTEGER DEFAULT 0
    );
  `,
  CACHED_PLANIFICATIONS: `
    CREATE TABLE IF NOT EXISTS cached_planifications (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      cached_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `,
  CACHED_AUDIT_EXECUTION: `
    CREATE TABLE IF NOT EXISTS cached_audit_execution (
      planif_id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      cached_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `
};
