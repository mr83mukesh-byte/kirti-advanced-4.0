import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOG_EVENT_TYPES, loggingStore } from '../src/database/logging.js';

test('moderation action logging is configurable independently per server', () => {
  const firstGuild = '981234567890123451';
  const secondGuild = '981234567890123452';
  assert.equal(LOG_EVENT_TYPES.moderation_action, 'Moderation actions');
  assert.equal(loggingStore.isEnabled(firstGuild, 'moderation_action'), true);
  assert.equal(loggingStore.isEnabled(secondGuild, 'moderation_action'), true);

  loggingStore.setEnabled(firstGuild, 'moderation_action', false);
  assert.equal(loggingStore.isEnabled(firstGuild, 'moderation_action'), false);
  assert.equal(loggingStore.isEnabled(secondGuild, 'moderation_action'), true);
});
