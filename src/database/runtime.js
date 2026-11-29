import { database } from './index.js';

database.exec(`
  CREATE TABLE IF NOT EXISTS bot_runtime (
    singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
    status TEXT NOT NULL CHECK (status IN ('starting', 'connected', 'reconnecting', 'disconnected')),
    started_at TEXT,
    last_seen_at TEXT
  );
  INSERT OR IGNORE INTO bot_runtime (singleton, status, started_at, last_seen_at)
  VALUES (1, 'disconnected', NULL, NULL);
`);

const readRuntime = database.prepare('SELECT status, started_at, last_seen_at FROM bot_runtime WHERE singleton = 1');
const updateStatus = database.prepare(`
  UPDATE bot_runtime
  SET status = ?,
      started_at = CASE WHEN ? = 'starting' THEN ? WHEN ? = 'connected' THEN COALESCE(started_at, ?) ELSE started_at END,
      last_seen_at = ?
  WHERE singleton = 1
`);
const touchRuntime = database.prepare(`
  UPDATE bot_runtime SET last_seen_at = ?
  WHERE singleton = 1 AND status = 'connected'
`);

export const runtimeStore = Object.freeze({
  setStatus(status) {
    if (!['starting', 'connected', 'reconnecting', 'disconnected'].includes(status)) {
      throw new TypeError('Invalid bot runtime status.');
    }
    const now = new Date().toISOString();
    updateStatus.run(status, status, now, status, now, now);
  },
  touch() {
    touchRuntime.run(new Date().toISOString());
  },
  get() {
    return readRuntime.get() ?? { status: 'disconnected', started_at: null, last_seen_at: null };
  },
});
