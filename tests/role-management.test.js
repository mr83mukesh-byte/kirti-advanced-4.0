import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PermissionFlagsBits } from 'discord.js';
import {
  assertMemberIsManageable,
  assertRoleIsManageable,
  executeRoleAction,
  resolveActorMember,
} from '../src/roles/management.js';

function permissions(values = []) {
  const granted = new Set(values);
  return {
    has(permission) {
      if (typeof permission === 'object' && permission?.toArray) return permission.toArray().every((item) => granted.has(item));
      return granted.has(permission) || granted.has('Administrator');
    },
    toArray() { return [...granted]; },
  };
}
function role(id, position, extra = {}) {
  return {
    id,
    name: `role-${id}`,
    position,
    managed: false,
    permissions: permissions(),
    color: 0,
    hoist: false,
    mentionable: false,
    comparePositionTo(other) { return Math.sign(position - other.position); },
    ...extra,
  };
}
function member(id, position, permissionBits = [PermissionFlagsBits.ManageRoles]) {
  const highest = role(`highest-${id}`, position);
  return {
    id,
    permissions: permissions(permissionBits),
    roles: { highest, cache: new Map() },
  };
}
function context() {
  const guild = { id: 'guild', ownerId: 'owner', roles: { cache: new Map() }, members: { cache: new Map() } };
  const actor = member('moderator', 5);
  const botMember = member('bot', 10, [PermissionFlagsBits.ManageRoles]);
  guild.roles.cache = new Map();
  guild.members.cache = new Map();
  return { guild, actor, botMember };
}

const manageableRole = () => role('role-1', 2);

test('resolves a full GuildMember for slash authorization rather than serialized interaction.member', async () => {
  const expected = member('moderator', 5);
  const guild = { members: { fetch: async (id) => (id === expected.id ? expected : null) } };
  assert.equal(await resolveActorMember(guild, { id: expected.id }), expected);
  await assert.rejects(resolveActorMember(guild, null), /Could not verify your server membership/);
});

test('role hierarchy allows managing a role below both moderator and bot', () => {
  const ctx = context();
  assert.doesNotThrow(() => assertRoleIsManageable({ ...ctx, role: manageableRole() }));
});

test('role hierarchy rejects equal or higher roles, managed roles, and roles at bot level', () => {
  const ctx = context();
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('high', 5) }), /below your highest role/);
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('managed', 2, { managed: true }) }), /Integration-managed/);
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: role('bot-high', 10) }), /My highest role must be above/);
});

test('member hierarchy rejects self, owner, bot, and members at or above actor/bot', () => {
  const ctx = context();
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: ctx.actor }), /cannot change your own roles/);
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: member('owner', 20) }), /server owner/);
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: ctx.botMember }), /cannot change my own roles/);
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: member('peer', 5) }), /below your highest role/);
  assert.throws(() => assertMemberIsManageable({ ...ctx, member: member('bot-peer', 10) }), /My highest role must be above/);
});

test('Manage Roles permission and hierarchy metadata are required', () => {
  const ctx = context();
  ctx.actor.permissions = permissions();
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: manageableRole() }), /need the Manage Roles permission/);
  ctx.actor = member('moderator', 5);
  ctx.botMember.permissions = permissions();
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: manageableRole() }), /I need the Manage Roles permission/);
  ctx.botMember = member('bot', 10);
  ctx.actor.roles = {};
  assert.throws(() => assertRoleIsManageable({ ...ctx, role: manageableRole() }), /Could not verify role hierarchy/);
});

test('role assignment blocks permission escalation', async () => {
  const ctx = context();
  const privilegedRole = role('privileged', 2, { permissions: permissions(['Administrator']) });
  ctx.guild.roles.cache.set(privilegedRole.id, privilegedRole);
  const target = member('target', 1);
  target.roles.cache = new Map();
  ctx.guild.members.cache.set(target.id, target);
  await assert.rejects(executeRoleAction('add', ctx, { role: privilegedRole, member: target }), /cannot assign a role that grants permissions/);
});

test('create validates names/colors and creates roles without granting permissions', async () => {
  const ctx = context();
  let created;
  ctx.guild.roles.create = async (data) => { created = data; return { id: 'created', name: data.name }; };
  await assert.rejects(executeRoleAction('create', ctx, { name: '  ', color: '#ffffff' }), /cannot be empty/);
  await assert.rejects(executeRoleAction('create', ctx, { name: 'Valid', color: 'red' }), /six-digit hex/);
  await executeRoleAction('create', ctx, { name: ' Helpers ', color: '#5865F2' });
  assert.deepEqual(created, { name: 'Helpers', colors: { primaryColor: 0x5865f2 } });
  assert.equal(Object.hasOwn(created, 'permissions'), false);
});

test('edit rejects empty updates and invalid booleans without changing permissions', async () => {
  const ctx = context();
  const editable = manageableRole();
  editable.edit = async (changes) => ({ ...editable, ...changes });
  ctx.guild.roles.cache.set(editable.id, editable);
  await assert.rejects(executeRoleAction('edit', ctx, { role: editable }), /at least one role property/);
  await assert.rejects(executeRoleAction('edit', ctx, { role: editable, hoist: 'yes' }), /must be true or false/);
  assert.match(await executeRoleAction('edit', ctx, { role: editable, mentionable: true }), /Updated role/);
});
