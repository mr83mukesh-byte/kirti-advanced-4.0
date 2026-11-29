import { test } from 'node:test';
import assert from 'node:assert/strict';
import { securityStore } from '../src/database/security.js';

test('raid quarantine is disabled by default and stores its role per server', () => {
  const guildA = '981234567890123461';
  const guildB = '981234567890123462';
  const defaults = securityStore.get(guildA);
  assert.equal(defaults.raidAutoQuarantine, false);
  assert.equal(defaults.quarantineRoleId, null);

  const saved = securityStore.save(guildA, {
    quarantineRoleId: '981234567890123463',
    raidAutoQuarantine: true,
  });
  assert.equal(saved.raidAutoQuarantine, true);
  assert.equal(saved.quarantineRoleId, '981234567890123463');
  assert.equal(securityStore.get(guildB).raidAutoQuarantine, false);
  assert.equal(securityStore.get(guildB).quarantineRoleId, null);
});

test('automatic raid quarantine cannot be enabled without a configured role', () => {
  const guildId = '981234567890123464';
  assert.throws(
    () => securityStore.save(guildId, { raidAutoQuarantine: true }),
    /Set a quarantine role/,
  );
});

test('quarantine role IDs are validated as Discord snowflakes', () => {
  const guildId = '981234567890123465';
  assert.throws(
    () => securityStore.save(guildId, { quarantineRoleId: 'not-a-role' }),
    /Invalid quarantine role ID/,
  );
});
