import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileStore, validateProfileImageUrl } from '../src/database/profiles.js';

const userId = '12345678901234567';

test('profile fields are trimmed, persisted, and reset independently', () => {
  profileStore.reset(userId);
  assert.equal(profileStore.set(userId, 'displayName', '  KIRTI User  ').displayName, 'KIRTI User');
  assert.equal(profileStore.set(userId, 'bio', '  Hello there  ').bio, 'Hello there');
  assert.equal(profileStore.set(userId, 'theme', 'purple').theme, 'purple');
  assert.equal(profileStore.get(userId).displayName, 'KIRTI User');
  profileStore.set(userId, 'avatarUrl', 'https://cdn.discordapp.com/avatar.png');
  profileStore.set(userId, 'backgroundUrl', 'https://images.unsplash.com/photo-123');
  assert.equal(profileStore.set(userId, 'avatarUrl', null).avatarUrl, null);
  assert.equal(profileStore.get(userId).backgroundUrl, 'https://images.unsplash.com/photo-123');
  profileStore.reset(userId);
  assert.equal(profileStore.get(userId).displayName, null);
  assert.equal(profileStore.get(userId).theme, 'blue');
});

test('profile text and theme validation rejects invalid input', () => {
  assert.throws(() => profileStore.set(userId, 'displayName', 'x'.repeat(33)), /1–32/);
  assert.throws(() => profileStore.set(userId, 'bio', 'x'.repeat(191)), /1–190/);
  assert.throws(() => profileStore.set(userId, 'theme', 'neon'), /Theme must be one of/);
  assert.throws(() => profileStore.set('not-a-snowflake', 'theme', 'blue'), /Invalid Discord user ID/);
});

test('profile image URLs require HTTPS and a direct image or supported CDN', () => {
  assert.equal(validateProfileImageUrl('https://cdn.discordapp.com/avatar.png'), 'https://cdn.discordapp.com/avatar.png');
  assert.equal(validateProfileImageUrl('https://images.unsplash.com/photo-123'), 'https://images.unsplash.com/photo-123');
  for (const value of [
    'http://example.com/image.png',
    'https://localhost/image.png',
    'https://127.0.0.1/image.png',
    'https://example.com/not-an-image',
    'https://user:pass@example.com/image.png',
  ]) {
    assert.throws(() => validateProfileImageUrl(value));
  }
});
