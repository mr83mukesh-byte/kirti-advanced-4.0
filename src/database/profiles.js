import { database } from './index.js';

database.exec([
  'CREATE TABLE IF NOT EXISTS user_profiles (',
  'user_id TEXT PRIMARY KEY, display_name TEXT, bio TEXT, avatar_url TEXT, background_url TEXT, theme TEXT NOT NULL DEFAULT \'blue\',',
  "updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  ');',
].join('\n'));

const getStmt = database.prepare('SELECT * FROM user_profiles WHERE user_id = ?');
const saveStmt = database.prepare([
  'INSERT INTO user_profiles (user_id, display_name, bio, avatar_url, background_url, theme)',
  'VALUES (@userId, @displayName, @bio, @avatarUrl, @backgroundUrl, @theme)',
  "ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name, bio=excluded.bio, avatar_url=excluded.avatar_url, background_url=excluded.background_url, theme=excluded.theme, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
].join('\n'));
const deleteStmt = database.prepare('DELETE FROM user_profiles WHERE user_id = ?');

const THEMES = Object.freeze({
  blue: 0x5865f2,
  purple: 0x9b59b6,
  pink: 0xeb459e,
  red: 0xed4245,
  orange: 0xe67e22,
  green: 0x2ecc71,
  gold: 0xf1c40f,
  dark: 0x2b2d31,
});
const URL_FIELDS = new Set(['avatarUrl', 'backgroundUrl']);
const TEXT_LIMITS = Object.freeze({ displayName: 32, bio: 190 });

export function validateProfileImageUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) throw new TypeError('Image URL must be a valid HTTPS URL under 2,048 characters.');
  let url;
  try { url = new URL(value); } catch { throw new TypeError('That image URL is invalid.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new TypeError('Use a public HTTPS image URL without login details or a custom port.');
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
    throw new TypeError('Private or local image hosts are not allowed.');
  }
  const imagePath = /\.(png|jpe?g|gif|webp|avif)$/i.test(url.pathname);
  const trustedCdn = ['cdn.discordapp.com', 'media.discordapp.net', 'images.unsplash.com', 'i.imgur.com'].includes(host);
  if (!imagePath && !trustedCdn) throw new TypeError('Use a direct image link ending in PNG, JPG, GIF, WEBP or AVIF, or a supported image CDN link.');
  return url.toString();
}

function normalize(row, userId) {
  return row ? {
    userId, displayName: row.display_name, bio: row.bio, avatarUrl: row.avatar_url,
    backgroundUrl: row.background_url, theme: row.theme, color: THEMES[row.theme] ?? THEMES.blue,
  } : { userId, displayName: null, bio: null, avatarUrl: null, backgroundUrl: null, theme: 'blue', color: THEMES.blue };
}

export const profileStore = Object.freeze({
  themes: Object.keys(THEMES),
  get(userId) { return normalize(getStmt.get(userId), userId); },
  set(userId, field, value) {
    if (!/^\d{17,20}$/.test(userId)) throw new TypeError('Invalid Discord user ID.');
    const current = this.get(userId);
    if (field === 'displayName' || field === 'bio') {
      const limit = TEXT_LIMITS[field];
      if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > limit) throw new RangeError(field === 'displayName' ? 'Display name must be 1–32 characters.' : 'Bio must be 1–190 characters.');
      current[field] = value.trim();
    } else if (URL_FIELDS.has(field)) {
      current[field] = value == null ? null : validateProfileImageUrl(value);
    } else if (field === 'theme') {
      const theme = String(value).toLowerCase();
      if (!Object.hasOwn(THEMES, theme)) throw new TypeError('Theme must be one of: ' + Object.keys(THEMES).join(', ') + '.');
      current.theme = theme;
    } else {
      throw new TypeError('Unsupported profile field.');
    }
    saveStmt.run({
      userId, displayName: current.displayName, bio: current.bio, avatarUrl: current.avatarUrl,
      backgroundUrl: current.backgroundUrl, theme: current.theme,
    });
    return this.get(userId);
  },
  reset(userId) { deleteStmt.run(userId); },
});
