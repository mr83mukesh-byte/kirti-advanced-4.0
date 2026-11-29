import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const dataDirectory = path.resolve(process.env.KIRTI_DATA_DIR || 'data');
mkdirSync(dataDirectory, { recursive: true });

export const database = new Database(path.join(dataDirectory, 'kirti.sqlite3'));
database.pragma('journal_mode = WAL');
database.pragma('foreign_keys = ON');
