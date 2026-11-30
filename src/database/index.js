import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const dataDirectory = path.resolve(process.env.KIRTI_DATA_DIR || 'data');
mkdirSync(dataDirectory, { recursive: true });

export const database = new DatabaseSync(path.join(dataDirectory, 'kirti.sqlite3'));
database.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
