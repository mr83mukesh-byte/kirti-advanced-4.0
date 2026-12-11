import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCommands, getCommandPayload } from '../src/handlers/commandHandler.js';
import { dispatchPrefixCommand, loadPrefixCommands } from '../src/handlers/prefixCommandHandler.js';
import { loadEvents } from '../src/handlers/eventHandler.js';
import { EventEmitter } from 'node:events';
import { levelFromXp } from '../src/features/levels.js';

const EXPECTED_COMMAND_NAMES = [
  'anti-nuke', 'automod', 'avatar', 'ban', 'birthday', 'botinfo', 'embed', 'fun', 'giveaway', 'help', 'invite',
  'kick', 'level', 'logging', 'ping', 'poll', 'profile', 'purge', 'role', 'say', 'security',
  'server', 'serverinfo', 'slowmode', 'starboard', 'suggestion', 'ticket', 'timeout', 'unban', 'untimeout', 'uptime',
  'userid', 'userinfo', 'warn', 'warnings', 'warnremove', 'welcome',
  'info', 'utility', 'math', 'text', 'community-tools', 'economy', 'ai', 'command',
].sort();

const EXPECTED_PREFIX_COMMAND_COUNT = 2000;

const client = {
  ws: { ping: 38 },
  uptime: 65_000,
  guilds: { cache: new Map() },
  user: { id: 'bot', tag: 'KIRTI#0000', displayAvatarURL: () => 'https://example.invalid/avatar.png' },
};

test('loads all slash modules with unique valid names and execute functions', async () => {
  assert.equal(await loadCommands(client), EXPECTED_COMMAND_NAMES.length);
  assert.deepEqual([...client.commands.keys()].sort(), EXPECTED_COMMAND_NAMES);
  for (const [name, command] of client.commands) {
    assert.equal(typeof command.execute, 'function', `${name} exports execute()`);
    assert.equal(command.data.toJSON().name, name, `${name} builder serializes with its registered name`);
  }
});

test('serializes the complete slash deployment payload without deploying it', async () => {
  const payload = await getCommandPayload();
  assert.equal(payload.length, EXPECTED_COMMAND_NAMES.length);
  assert.deepEqual(payload.map(({ name }) => name).sort(), EXPECTED_COMMAND_NAMES);
  assert.equal(new Set(payload.map(({ name }) => name)).size, EXPECTED_COMMAND_NAMES.length);
  for (const command of payload) {
    assert.equal(typeof command.description, 'string');
    assert.ok(command.description.length > 0);
  }
  const actionCount = payload.reduce((total, command) => {
    const options = command.options ?? [];
    const subcommands = options.filter((option) => option.type === 1);
    const groups = options.filter((option) => option.type === 2);
    if (subcommands.length) return total + subcommands.length;
    if (groups.length) return total + groups.reduce((sum, group) => sum + (group.options ?? []).filter((option) => option.type === 1).length, 0);
    return total + 1;
  }, 0);
  assert.ok(payload.length <= 100, 'Discord top-level chat-input command limit is respected');
  assert.ok(actionCount >= 159, `Expected at least 155 slash actions, received ${actionCount}`);
  const byName = new Map(payload.map((command) => [command.name, command]));
  assert.ok(byName.has('ai'), '/ai provides the searchable AI task interface');
  assert.ok(byName.has('command'), '/command provides the universal command catalog');
  assert.deepEqual(byName.get('command').options.map((option) => option.name), ['search', 'info', 'count']);
  assert.equal(byName.get('ai').options.find((option) => option.name === 'domain').autocomplete, true);
  assert.equal(byName.get('ai').options.find((option) => option.name === 'task').autocomplete, true);
  for (const [name, expected] of Object.entries({
    math: ['add', 'subtract', 'multiply', 'divide', 'power', 'remainder', 'percentage', 'average', 'minimum', 'maximum', 'round', 'square-root', 'absolute', 'factorial'],
    text: ['uppercase', 'lowercase', 'titlecase', 'reverse', 'trim', 'word-count', 'character-count', 'line-count', 'deduplicate-lines', 'sort-lines', 'replace', 'slug', 'word-frequency'],
    'community-tools': ['would-you-rather', 'icebreaker', 'compliment', 'rps', 'team-split', 'random-number', 'daily-question', 'random-color', 'fortune-cookie'],
    economy: ['balance', 'leaderboard', 'daily', 'weekly', 'monthly', 'work', 'deposit', 'withdraw', 'pay', 'inventory', 'shop', 'buy', 'sell', 'history', 'streak', 'admin-give'],
  })) {
    const command = byName.get(name);
    assert.ok(command, `/${name} is registered`);
    assert.deepEqual(command.options.map((option) => option.name), expected);
  }
});

test('loads all prefix modules with required metadata and unique names', async () => {
  assert.equal(await loadPrefixCommands(client), EXPECTED_PREFIX_COMMAND_COUNT);
  const expectedExtra = ["created","joined","roles","permissions","membercount","servericon","serverbanner","channelinfo","roleinfo","boosts","uptimeseconds","latency","choose","coinflip","dice"];
  for (const name of expectedExtra) assert.ok(client.prefixCommands.has(name), `prefix command +${name} is loaded`);
  const aiNames = [...client.prefixCommands.keys()].filter((name) => name.startsWith('ai-'));
  assert.equal(aiNames.length, 1546);
  assert.equal(new Set(aiNames).size, 1546);
  assert.ok(client.prefixCommands.has('ai-assistant-help'));
  assert.ok(client.prefixCommands.has('ai-study-explain'));
  assert.ok(client.prefixCommands.has('ai-blox-fruits-plan'));
  assert.ok(client.prefixCommands.has('ai-cybersecurity-checklist'));
  assert.ok(client.prefixCommands.has('ai-study-study-guide'));
  assert.ok(client.prefixCommands.has('ai-mathematics-worked-example'));
  assert.ok(client.prefixCommands.has('ai-cybersecurity-risk-assessment'));
  assert.ok(client.prefixCommands.has('ai-assistant-prompt-builder'));
  assert.ok(client.prefixCommands.has('ai-assistant-cover-letter-outline'));
  assert.ok(client.prefixCommands.has('command-count'));
  assert.ok(client.prefixCommands.has('command-search'));
  const automodNames = [...client.prefixCommands.keys()].filter((name) => name.startsWith('am-'));
  assert.equal(automodNames.length, 100);
  assert.equal(new Set(automodNames).size, 100);
  const economyNames = [...client.prefixCommands.keys()].filter((name) => name.startsWith('eco-'));
  assert.equal(economyNames.length, 300);
  assert.equal(new Set(economyNames).size, 300);
  assert.ok(client.prefixCommands.has('eco-balance'));
  assert.ok(client.prefixCommands.has('eco-daily'));
  assert.ok(client.prefixCommands.has('eco-admin-give'));
  assert.equal(client.prefixCommands.size, EXPECTED_PREFIX_COMMAND_COUNT);
  for (const [name, command] of client.prefixCommands) {
    assert.equal(command.name, name);
    assert.equal(typeof command.description, 'string');
    assert.ok(command.description.length > 0);
    assert.equal(typeof command.category, 'string');
    assert.ok(command.category.length > 0);
    assert.equal(typeof command.execute, 'function');
  }
});

test('prefix dispatcher ignores non-prefix messages and invokes +ping', async () => {
  const replies = [];
  const message = {
    guild: { members: { me: { permissions: { has: () => true } } } },
    author: { bot: false },
    content: '+ping',
    member: { permissions: { has: () => true } },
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
    author: { bot: false },
    content: '+say hello',
    member: { permissions: { has: () => false } },
    channel: { permissionsFor: () => ({ has: () => true }), send: async () => { throw new Error('must not send'); } },
    reply: async (payload) => replies.push(payload),
  };
  await dispatchPrefixCommand(message, client);
  assert.match(replies[0], /required permissions/);
});


test('loads all event modules without duplicate event names', async () => {
  const client = new EventEmitter();
  const count = await loadEvents(client);
  assert.equal(count, 21);
  assert.equal(client.listenerCount('ready'), 1);
  assert.equal(client.listenerCount('messageReactionAdd'), 1);
});

test('level XP curve produces stable level progress', () => {
  assert.deepEqual(levelFromXp(0), { level: 0, current: 0, required: 100 });
  assert.deepEqual(levelFromXp(100), { level: 1, current: 0, required: 155 });
  assert.deepEqual(levelFromXp(255), { level: 2, current: 0, required: 220 });
});
