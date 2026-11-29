import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTOMOD_PROFILES, detectAutomodProfile } from '../src/moderation/automodProfiles.js';

function message(content, extra = {}) {
  return {
    content,
    guild: { id: '12345678901234567' },
    author: { id: '23456789012345678' },
    attachments: { size: 0 },
    ...extra,
  };
}

test('registers exactly 100 uniquely named AutoMod profiles', () => {
  const keys = Object.keys(AUTOMOD_PROFILES);
  assert.equal(keys.length, 100);
  assert.equal(new Set(keys).size, 100);
  for (const [key, profile] of Object.entries(AUTOMOD_PROFILES)) {
    assert.equal(profile.key, key);
    assert.ok(profile.label.length > 0);
  }
});

test('detects representative link, invite, scam and text-flood patterns', () => {
  assert.equal(detectAutomodProfile('invite-links', message('Join https://discord.gg/example')), true);
  assert.equal(detectAutomodProfile('external-links', message('Visit https://example.com')), true);
  assert.equal(detectAutomodProfile('nitro-scam-phrases', message('Claim free Discord Nitro now')), true);
  assert.equal(detectAutomodProfile('password-requests', message('Send me your password')), true);
  assert.equal(detectAutomodProfile('repeated-characters', message('aaaaaaaaaaaa')), true);
  assert.equal(detectAutomodProfile('excessive-caps', message('THIS MESSAGE IS ALL UPPERCASE')), true);
});

test('detects dynamic emoji and attachment floods', () => {
  assert.equal(detectAutomodProfile('emoji-flood', message('😀'.repeat(15))), true);
  assert.equal(detectAutomodProfile('attachment-flood', message('', { attachments: { size: 6 } })), true);
});

test('does not flag ordinary conversation with common text filters', () => {
  const normal = message('Hello everyone, see you at school tomorrow.');
  assert.equal(detectAutomodProfile('invite-links', normal), false);
  assert.equal(detectAutomodProfile('external-links', normal), false);
  assert.equal(detectAutomodProfile('nitro-scam-phrases', normal), false);
  assert.equal(detectAutomodProfile('excessive-caps', normal), false);
});
