import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCommands } from '../src/handlers/commandHandler.js';
import { dispatchPrefixCommand, loadPrefixCommands } from '../src/handlers/prefixCommandHandler.js';

const client = { ws: { ping: 38 }, uptime: 65_000, guilds: { cache: new Map() }, user: { tag: 'KIRTI#0000', displayAvatarURL: () => 'https://example.invalid/avatar.png' } };

test('loads the initial slash command batch without duplicate names', async () => {
  assert.equal(await loadCommands(client), 12);
  assert.deepEqual([...client.commands.keys()].sort(), ['avatar', 'botinfo', 'embed', 'help', 'invite', 'ping', 'poll', 'say', 'serverinfo', 'uptime', 'userid', 'userinfo']);
});

test('loads the initial prefix command set without duplicate names', async () => {
  assert.equal(await loadPrefixCommands(client), 12);
  assert.deepEqual([...client.prefixCommands.keys()].sort(), ['avatar', 'botinfo', 'embed', 'help', 'invite', 'ping', 'poll', 'say', 'serverinfo', 'uptime', 'userid', 'userinfo']);
});

test('prefix dispatcher ignores non-prefix messages and invokes +ping', async () => {
  const replies = [];
  const message = {
    guild: { members: { me: { permissions: { has: () => true } } } },
    author: { bot: false }, content: '+ping', member: { permissions: { has: () => true } },
    channel: { permissionsFor: () => ({ has: () => true }) },
    reply: async (payload) => replies.push(payload),
  };
  await dispatchPrefixCommand({ ...message, content: 'hello' }, client);
  assert.equal(replies.length, 0);
  await dispatchPrefixCommand(message, client);
  assert.equal(replies.length, 1);
  assert.equal(replies[0].embeds[0].data.title, 'KIRTI Ping');
});

test('prefix dispatcher enforces configured user permissions', async () => {
  const replies = [];
  const message = {
    guild: { members: { me: { permissions: { has: () => true } } } },
    author: { bot: false }, content: '+say hello', member: { permissions: { has: () => false } },
    channel: { permissionsFor: () => ({ has: () => true }), send: async () => { throw new Error('must not send'); } },
    reply: async (payload) => replies.push(payload),
  };
  await dispatchPrefixCommand(message, client);
  assert.match(replies[0], /required permissions/);
});
