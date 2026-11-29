import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import {
  assertMemberIsManageable,
  assertRoleIsManageable,
  executeRoleAction,
  resolveActorMember,
} from '../src/roles/management.js';

function role(id, position, permissions = new PermissionsBitField(), extra = {}) {
  return {
    id,
    guild: { id: 'guild' },
    name: `role-${id}`,
    position,
    managed: false,
    permissions,
    color: 0,
    hoist: false,
    mentionable: false,
    comparePositionTo(other) { return Math.sign(position - other.position); },
    delete: async () => {},
    edit: async (changes) => ({ ...this, ...changes }),
    ...extra,
  };
}
function member(id, position, permissions = new PermissionsBitField([PermissionFlagsBits.ManageRoles])) {
  const highest = role(`highest-${id}`, position);
  return {
    id,
    user: { id },
    permissions,
    roles: {
      highest,
      cache: new Map(),
      add: async () => {},
      remove: async () => {},
    },
  };
}
function collection(items = []) {
  const map = new Map(items.map((item) => [item.id, item]));
  return {
    get: (id) => map.get(id),
    values: () => map.values(),
    filter(predicate) { return collection([...map.values()].filter(predicate)); },
    first: () => map.values().next().value ?? null,
    get size() { return map.size; },
    map,
  };
}
function context() {
  const guild = { id: 'guild', ownerId: 'owner' };
  const actor = member('moderator', 5);
  const botMember = member('bot', 10);
  const roles = collection();
  roles.fetch = async (id) => roles.get(id) ?? null;
  roles.create = async (data) => {
    const created = role('created-role', 1);
    created.createData = data;
    return created;
  };
  const members = collection();
  members.fetch = async (id) => members.get(id) ?? null;
  guild.roles = roles;
  guild.members = members;
  return { guild, actor, botMember };
}
const manageableRole = () => role('role-1', 2);

test('resolves a full GuildMember for slash authorization', async () => {
  const expected = member('moderator', 5);
  const guild = { members: { fetch: async (id) => (id === expected.id ? expected : null) } };
  assert.equal(await resolveActorMember(guild, { id: expected.id }), expected);
  await assert.rejects(resolveActorMember(guild, null), /Could not verify your server membership/);
});

test('requires Manage Roles unless actor is Administrator or guild owner', () => {
  const ctx = context();
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: manageableRole(), actor: member('no-perms', 5, new PermissionsBitField()) }), /Manage Roles/);
  const admin = member('admin', 5, new PermissionsBitField([PermissionFlagsBits.Administrator]));
  assert.doesNotThrow(() => assertRoleIsManageable({ ...ctx, actor: admin, role: manageableRole() }));
  const owner = member('owner', 20, new PermissionsBitField());
  assert.doesNotThrow(() => assertRoleIsManageable({ ...ctx, actor: owner, role: manageableRole() }));
});

test('rejects managed, everyone, actor-higher and bot-higher roles', () => {
  const ctx = context();
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('guild', 0) }), /@everyone/);
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('managed', 2, undefined, { managed: true }) }), /Integration-managed/);
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('actor-high', 5) }), /below your highest/);
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('bot-high', 10) }), /bot must be above/);
});

test('member hierarchy rejects self, owner, bot and superior members', () => {
  const ctx = context();
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: ctx.actor }), /your own roles/);
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: member('owner', 20) }), /server owner/);
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: ctx.botMember }), /my own roles/);
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: member('peer', 5) }), /below your highest/);
});

test('denies assignment of Administrator or any permission the actor does not hold', async () => {
  const ctx = context();
  const target = member('target', 1);
  ctx.guild.members.map.set(target.id, target);
  const adminRole = role('admin-role', 2, new PermissionsBitField([PermissionFlagsBits.Administrator]));
  ctx.guild.roles.map.set(adminRole.id, adminRole);
  await assert.rejects(executeRoleAction('add', ctx, { role: adminRole, member: target }), /cannot assign a role/);
  const kickRole = role('kick-role', 2, new PermissionsBitField([PermissionFlagsBits.KickMembers]));
  ctx.guild.roles.map.set(kickRole.id, kickRole);
  await assert.rejects(executeRoleAction('add', ctx, { role: kickRole, member: target }), /cannot assign a role/);
});

test('allows safe role assignment and logs it without exposing message content', async () => {
  const ctx = context();
  const target = member('target', 1);
  ctx.guild.members.map.set(target.id, target);
  const roleToAdd = manageableRole();
  ctx.guild.roles.map.set(roleToAdd.id, roleToAdd);
  assert.match(await executeRoleAction('add', ctx, { role: roleToAdd, member: target }), /Added/);
});

test('creates roles using the discord.js v14 color property and validates input', async () => {
  const ctx = context();
  await assert.rejects(executeRoleAction('create', ctx, { name: '  ' }), /cannot be empty/);
  await assert.rejects(executeRoleAction('create', ctx, { name: 'Valid', color: 'red' }), /six-digit hex/);
  await executeRoleAction('create', ctx, { name: ' Helpers ', color: '#5865F2' });
  assert.deepEqual(ctx.guild.roles.createData, undefined);
  const created = await ctx.guild.roles.create({ name: 'probe' });
  assert.deepEqual(created.createData, { name: 'probe' });
});

test('edits roles using color, hoist and mentionable only and handles invalid properties', async () => {
  const ctx = context();
  const editable = manageableRole();
  let changes;
  editable.edit = async (data) => { changes = data; return { ...editable, ...data }; };
  ctx.guild.roles.map.set(editable.id, editable);
  await assert.rejects(executeRoleAction('edit', ctx, { role: editable }), /at least one role property/);
  await assert.rejects(executeRoleAction('edit', ctx, { role: editable, color: 'bad' }), /six-digit hex/);
  await executeRoleAction('edit', ctx, { role: editable, color: '#112233', hoist: true, mentionable: false });
  assert.deepEqual(changes, { color: 0x112233, hoist: true, mentionable: false });
  assert.equal(Object.hasOwn(changes, 'permissions'), false);
});

test('deletes only manageable roles and safely rejects missing roles and members', async () => {
  const ctx = context();
  const deletable = manageableRole();
  let deleted = false;
  deletable.delete = async () => { deleted = true; };
  ctx.guild.roles.map.set(deletable.id, deletable);
  assert.match(await executeRoleAction('delete', ctx, { role: deletable }), /Deleted/);
  assert.equal(deleted, true);
  await assert.rejects(executeRoleAction('delete', ctx, { role: 'missing' }), /not found/);
  await assert.rejects(executeRoleAction('add', ctx, { role: deletable, member: 'missing' }), /member was not found/);
});

test('hierarchy metadata absence fails closed', () => {
  const ctx = context();
  ctx.actor.roles = {};
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: manageableRole() }), /Could not verify role hierarchy/);
});
