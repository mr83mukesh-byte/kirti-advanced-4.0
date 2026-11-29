import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ticketStore } from '../src/database/tickets.js';

test('ticket settings reject @everyone as the staff role', () => {
  const guildId = '100000000000000001';
  assert.throws(
    () => ticketStore.saveSettings(guildId, { staffRoleId: guildId }),
    /@everyone role cannot be used as ticket staff/,
  );
});

test('ticket settings accept a distinct valid staff role', () => {
  const guildId = '100000000000000001';
  const roleId = '100000000000000002';
  const settings = ticketStore.saveSettings(guildId, { staffRoleId: roleId });
  assert.equal(settings.staffRoleId, roleId);
});
