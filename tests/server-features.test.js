import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serverFeatureStore } from '../src/database/serverFeatures.js';

test('custom commands cannot shadow built-in prefix command names or reserved modules', () => {
  for (const name of ['profile', 'created', 'anti-nuke', 'am-fake-login-page-links', 'eco-balance']) {
    assert.throws(() => serverFeatureStore.saveCustom('12345678901234567', name, 'shadow'), /reserved/);
  }
});

test('custom commands can be created, read, and removed when names are free', () => {
  const guildId = '12345678901234568';
  serverFeatureStore.saveCustom(guildId, 'hello-there', 'Hello {user}');
  assert.equal(serverFeatureStore.getCustom(guildId, 'hello-there'), 'Hello {user}');
  assert.equal(serverFeatureStore.removeCustom(guildId, 'hello-there'), true);
  assert.equal(serverFeatureStore.getCustom(guildId, 'hello-there'), null);
});
