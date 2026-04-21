// src/db/sync.service.ts
import { Platform } from 'react-native';
import api from '../api';

class SyncService {
  private db: any = null;
  private available = false;

  async init() {
    // SQLite non supporté sur web
    if (Platform.OS === 'web') {
      console.log('[SyncService] Web — SQLite désactivé');
      return;
    }

    try {
      const SQLite = require('expo-sqlite');
      this.db = await SQLite.openDatabaseAsync('auditpro.db');
      await this.db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS offline_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          endpoint TEXT NOT NULL,
          method TEXT NOT NULL,
          body TEXT,
          synced INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS cached_planifications (
          id INTEGER PRIMARY KEY,
          data TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS cached_audit_execution (
          id INTEGER PRIMARY KEY,
          data TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `);
      this.available = true;
      console.log('[SyncService] SQLite initialisé');
    } catch (e) {
      console.warn('[SyncService] SQLite init échoué — mode online uniquement', e);
      this.available = false;
    }
  }

  async queueRequest(endpoint: string, method: string, body?: any) {
    if (!this.db || !this.available) return;
    await this.db.runAsync(
      'INSERT INTO offline_queue (endpoint, method, body) VALUES (?, ?, ?)',
      [endpoint, method, body ? JSON.stringify(body) : null]
    );
  }

  async flushQueue() {
    if (!this.db || !this.available) return;
    const queue = await this.db.getAllAsync<{
      id: number; endpoint: string; method: string; body: string | null;
    }>('SELECT * FROM offline_queue WHERE synced = 0 ORDER BY created_at ASC');

    for (const item of queue) {
      try {
        await api({
          url: item.endpoint,
          method: item.method,
          data: item.body ? JSON.parse(item.body) : undefined,
        } as any);
        await this.db.runAsync(
          'UPDATE offline_queue SET synced = 1 WHERE id = ?',
          [item.id]
        );
      } catch (e) {
        console.error('[SyncService] Sync échoué:', e);
        break;
      }
    }
  }

  async getQueueCount(): Promise<number> {
    if (!this.db || !this.available) return 0;
    const result = await this.db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM offline_queue WHERE synced = 0'
    );
    return result?.count ?? 0;
  }

  isAvailable() { return this.available; }
}

export const syncService = new SyncService();