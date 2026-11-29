import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSnowflake, parseModerationDuration } from '../dashboard/server/validation.js';

test('accepts valid Discord snowflakes and rejects malformed IDs', () => {
  assert.equal(validateSnowflake('12345678901234567'), true);
  assert.equal(validateSnowflake('12345678901234567890'), true);
  assert.equal(validateSnowflake('1234567890123456'), false);
  assert.equal(validateSnowflake('123456789012345678901'), false);
  assert.equal(validateSnowflake('\\\\12345678901234567'), false);
  assert.equal(validateSnowflake(12345678901234567), false);
});

test('parses supported moderation durations', () => {
  assert.equal(parseModerationDuration('1s'), 1_000);
  assert.equal(parseModerationDuration('10m'), 600_000);
  assert.equal(parseModerationDuration('2h'), 7_200_000);
  assert.equal(parseModerationDuration('28d'), 28 * 24 * 60 * 60 * 1000);
  assert.equal(parseModerationDuration('10M'), 600_000);
});

test('rejects unsafe moderation durations', () => {
  for (const value of ['0s', '500ms', '29d', '999999d', '10', '-1m', '', null]) {
    assert.equal(parseModerationDuration(value), null, String(value));
  }
});
