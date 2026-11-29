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
  CREATE TABLE IF NOT EXISTS bot_presence (
    singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
    desired_status TEXT NOT NULL CHECK (desired_status IN ('online', 'idle', 'dnd', 'invisible'))
  );
  INSERT OR IGNORE INTO bot_presence (singleton, desired_status) VALUES (1, 'online');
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
const readPresence = database.prepare('SELECT desired_status FROM bot_presence WHERE singleton = 1');
const writePresence = database.prepare('UPDATE bot_presence SET desired_status = ? WHERE singleton = 1');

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
  getPresence() {
    return readPresence.get()?.desired_status ?? 'online';
  },
  setPresence(status) {
    if (!['online', 'idle', 'dnd', 'invisible'].includes(status)) {
      throw new TypeError('Invalid Discord presence status.');
    }
    writePresence.run(status);
    return status;
  },
});
