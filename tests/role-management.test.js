import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import { assertRoleIsManageable, executeRoleAction, resolveActorMember } from '../src/roles/management.js';

function makeRole(id, position, permissions = new PermissionsBitField(), extra = {}) {
  return {
    id, name: `role-${id}`, position, managed: false, permissions, color: 0, hoist: false, mentionable: false,
    comparePositionTo(other) { return Math.sign(position - other.position); },
    delete: async () => {}, edit: async (changes) => ({ ...roleRef, ...changes }), ...extra,
  };
  function roleRef() {}
}
function role(id, position, permissions = new PermissionsBitField(), extra = {}) {
  const value = {
    id, name: `role-${id}`, position, managed: false, permissions, color: 0, hoist: false, mentionable: false,
    comparePositionTo(other) { return Math.sign(position - other.position); },
    delete: async () => {}, edit: async (changes) => ({ ...value, ...changes }), ...extra,
  };
  return value;
}
function member(id, position, permissions = new PermissionsBitField([PermissionFlagsBits.ManageRoles])) {
  return { id, user: { id }, permissions, roles: { highest: role(`highest-${id}`, position), cache: new Map(), add: async () => {}, remove: async () => {} } };
}
function collection(items = []) {
  const map = new Map(items.map((item) => [item.id, item]));
  return {
    get: (id) => map.get(id), values: () => map.values(),
    filter(predicate) { return collection([...map.values()].filter(predicate)); },
    first: () => map.values().next().value ?? null,
    get size() { return map.size; }, map,
  };
}
function context() {
  const guild = { id: 'guild', ownerId: 'owner' };
  const roles = collection();
  roles.fetch = async (id) => id ? (roles.get(id) ?? null) : roles;
  roles.create = async (data) => { guild.lastCreatedRole = data; return role('new-role', 1); };
  const members = collection();
  members.fetch = async (id) => members.get(id) ?? null;
  guild.roles = roles;
  guild.members = members;
  return { guild, actor: member('moderator', 5), botMember: member('bot', 10) };
}

test('fetches a real GuildMember for authorization', async () => {
  const expected = member('moderator', 5);
  assert.equal(await resolveActorMember({ members: { fetch: async () => expected } }, { id: expected.id }), expected);
  await assert.rejects(resolveActorMember({ members: { fetch: async () => { const error = new Error(); error.code = 10007; throw error; } } }, { id: 'x' }), /current server member/);
});

test('checks Manage Roles, Administrator and guild owner permissions', () => {
  const ctx = context();
  assert.throws(() => assertRoleIsManageable({ ...ctx, actor: member('no-perms', 5, new PermissionsBitField()), role: role('r', 2) }), /Manage Roles/);
  assert.doesNotThrow(() => assertRoleIsManageable({ ...ctx, actor: member('admin', 5, new PermissionsBitField([PermissionFlagsBits.Administrator])), role: role('r', 2) }));
  assert.doesNotThrow(() => assertRoleIsManageable({ ...ctx, actor: member('owner', 20, new PermissionsBitField()), role: role('r', 2) }));
});

test('rejects everyone, managed roles, and actor/bot hierarchy violations', () => {
  const ctx = context();
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('guild', 0) }), /@everyone/);
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('managed', 2, new PermissionsBitField(), { managed: true }) }), /Integration-managed/);
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('actor-high', 5) }), /below your highest/);
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('bot-high', 10) }), /My highest role must be above/);
});

test('blocks Administrator and permission escalation when assigning roles', async () => {
  const ctx = context();
  const target = member('target', 1);
  ctx.guild.members.map.set(target.id, target);
  for (const [id, permission] of [['admin', PermissionFlagsBits.Administrator], ['kick', PermissionFlagsBits.KickMembers]]) {
    const elevated = role(id, 2, new PermissionsBitField([permission]));
    ctx.guild.roles.map.set(id, elevated);
    await assert.rejects(executeRoleAction('add', ctx, { role: id, member: target }), /cannot assign a role/);
  }
});

test('creates roles with discord.js v14 color property and rejects invalid input', async () => {
  const ctx = context();
  await assert.rejects(executeRoleAction('create', ctx, { name: '' }), /cannot be empty/);
  await assert.rejects(executeRoleAction('create', ctx, { name: 'OK', color: 'red' }), /six-digit hex/);
  await executeRoleAction('create', ctx, { name: 'Helpers', color: '#5865F2' });
  assert.deepEqual(ctx.guild.lastCreatedRole, { name: 'Helpers', color: 0x5865f2 });
});

test('edits use color and editable flags only', async () => {
  const ctx = context();
  let changes;
  const editable = role('edit-me', 2, new PermissionsBitField(), { edit: async (data) => { changes = data; return { name: 'updated' }; } });
  ctx.guild.roles.map.set(editable.id, editable);
  await assert.rejects(executeRoleAction('edit', ctx, { role: editable }), /at least one role property/);
  await executeRoleAction('edit', ctx, { role: editable, color: '#123456', hoist: true, mentionable: false });
  assert.deepEqual(changes, { color: 0x123456, hoist: true, mentionable: false });
});

test('deletes manageable role and rejects missing role/member', async () => {
  const ctx = context();
  let wasDeleted = false;
  const deletable = role('del', 2, new PermissionsBitField(), { delete: async () => { wasDeleted = true; } });
  ctx.guild.roles.map.set(deletable.id, deletable);
  assert.match(await executeRoleAction('delete', ctx, { role: deletable }), /Deleted/);
  assert.equal(wasDeleted, true);
  await assert.rejects(executeRoleAction('delete', ctx, { role: 'missing' }), /not found/);
  await assert.rejects(executeRoleAction('add', ctx, { role: deletable, member: 'missing' }), /member was not found/);
});

test('adds/removes roles from lower members and tolerates disabled logging', async () => {
  const ctx = context();
  const assignedRole = role('assign', 2);
  const target = member('target', 1);
  ctx.guild.roles.map.set(assignedRole.id, assignedRole);
  ctx.guild.members.map.set(target.id, target);
  assert.match(await executeRoleAction('add', ctx, { role: assignedRole, member: target }), /Added/);
  target.roles.cache.set(assignedRole.id, assignedRole);
  assert.match(await executeRoleAction('remove', ctx, { role: assignedRole, member: target }), /Removed/);
});
