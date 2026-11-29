const MAX_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000;

export function validateSnowflake(value) {
  return typeof value === 'string' && /^\d{17,20}$/.test(value);
}

export function parseModerationDuration(value) {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d{1,5})(s|m|h|d)$/i);
  if (!match) return null;
  const multiplier = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2].toLowerCase()];
  const milliseconds = Number(match[1]) * multiplier;
  return Number.isSafeInteger(milliseconds) && milliseconds >= 1000 && milliseconds <= MAX_TIMEOUT_MS
    ? milliseconds
    : null;
}
