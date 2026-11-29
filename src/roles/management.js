import { PermissionFlagsBits } from 'discord.js';

export class RoleManagementError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RoleManagementError';
    this.userFacing = true;
  }
}

function fail(message) { throw new RoleManagementError(message); }

function parseSnowflake(value) {
  const match = String(value ?? '').trim().match(/^(?:<@&?(\d{17,20})>|<@!(\d{17,20})>|(\d{17,20}))$/);
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? null;
}

export async function resolveActorMember(guild, user) {
  if (!guild || !user?.id) fail('Could not verify your server membership. Please try again.');
  try {
    return await guild.members.fetch(user.id);
  } catch (error) {
    if (error?.code === 10007 || error?.code === 10013) fail('You must be a current server member to manage roles.');
    throw error;
  }
}

export function assertRoleManagementContext({ guild, actor, botMember }) {
  if (!guild || !actor || !botMember) fail('This action requires a server, a verified member, and the bot member.');
  if (typeof actor.permissions?.has !== 'function' || !actor.permissions.has(PermissionFlagsBits.ManageRoles)) {
    fail('You need the Manage Roles permission to do that.');
  }
  if (typeof botMember.permissions?.has !== 'function' || !botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
    fail('I need the Manage Roles permission to do that.');
  }
  if (!actor.roles?.highest || !botMember.roles?.highest) fail('Could not verify role hierarchy. Please try again.');
}

export function assertRoleIsManageable({ guild, actor, botMember, role, requireRolePermissions = false }) {
  assertRoleManagementContext({ guild, actor, botMember });
  if (!role) fail('That role was not found in this server.');
  if (role.id === guild.id) fail('The @everyone role cannot be managed with this command.');
  if (role.managed) fail('Integration-managed roles cannot be changed by this command.');
  if (typeof role.comparePositionTo !== 'function') fail('Could not verify the role hierarchy.');
  if (actor.id !== guild.ownerId && role.comparePositionTo(actor.roles.highest) >= 0) {
    fail('You can only manage roles below your highest role.');
  }
  if (role.comparePositionTo(botMember.roles.highest) >= 0) {
    fail('My highest role must be above the role you want to manage.');
  }
  if (requireRolePermissions) {
    if (typeof actor.permissions.has !== 'function' || !actor.permissions.has(role.permissions)) {
      fail('You cannot assign a role that grants permissions you do not have.');
    }
  }
}

export function assertMemberIsManageable({ guild, actor, botMember, member }) {
  assertRoleManagementContext({ guild, actor, botMember });
  if (!member) fail('That member was not found in this server.');
  if (member.id === guild.ownerId) fail('The server owner cannot be changed with this command.');
  if (member.id === actor.id) fail('You cannot change your own roles with this command.');
  if (member.id === botMember.id) fail('I cannot change my own roles.');
  if (!member.roles?.highest || typeof member.roles.highest.comparePositionTo !== 'function') {
    fail('Could not verify the member’s role hierarchy.');
  }
  if (actor.id !== guild.ownerId && member.roles.highest.comparePositionTo(actor.roles.highest) >= 0) {
    fail('You can only manage members below your highest role.');
  }
  if (member.roles.highest.comparePositionTo(botMember.roles.highest) >= 0) {
    fail('My highest role must be above the member’s highest role.');
  }
}

async function resolveRole(guild, input) {
  if (input && typeof input === 'object' && input.id) return guild.roles.cache.get(input.id) ?? input;
  const id = parseSnowflake(input);
  if (id) {
    try { return await guild.roles.fetch(id); }
    catch (error) { if (error?.code === 10011) return null; throw error; }
  }
  const matches = guild.roles.cache.filter((role) => role.name.toLowerCase() === String(input ?? '').trim().toLowerCase());
  if (matches.size > 1) fail('More than one role has that name; use its role ID instead.');
  return matches.first() ?? null;
}

async function resolveMember(guild, input) {
  if (input && typeof input === 'object' && input.id) return guild.members.cache.get(input.id) ?? input;
  const id = parseSnowflake(input);
  if (!id) return null;
  try { return await guild.members.fetch(id); }
  catch (error) { if (error?.code === 10007 || error?.code === 10013) return null; throw error; }
}

function validateName(value) {
  const name = String(value ?? '').trim();
  if (!name) fail('Role name cannot be empty.');
  if (name.length > 100) fail('Role names must be 100 characters or fewer.');
  return name;
}

function validateColor(value) {
  if (value == null || value === '') return undefined;
  if (!/^#?[0-9a-f]{6}$/i.test(String(value).trim())) fail('Color must be a six-digit hex value, such as `#5865F2`.');
  return Number.parseInt(String(value).trim().replace(/^#/, ''), 16);
}

function validateBoolean(value, label) {
  if (typeof value !== 'boolean') fail(`${label} must be true or false.`);
  return value;
}

export async function executeRoleAction(action, { guild, actor, botMember }, input = {}) {
  assertRoleManagementContext({ guild, actor, botMember });

  if (action === 'create') {
    const name = validateName(input.name);
    const color = validateColor(input.color);
    const role = await guild.roles.create({ name, ...(color === undefined ? {} : { colors: { primaryColor: color } }) });
    return `Created role **${role.name}** (<@&${role.id}>).`;
  }

  if (action === 'list') {
    const roles = [...guild.roles.cache.values()]
      .sort((left, right) => right.position - left.position)
      .map((role) => `• ${role.name} — ID: ${role.id}${role.managed ? ' (managed)' : ''}`);
    return (roles.join('\n') || 'No roles found.').slice(0, 1900);
  }

  const role = await resolveRole(guild, input.role);
  if (action === 'info') {
    if (!role) fail('That role was not found in this server.');
    const permissionNames = role.permissions.toArray().slice(0, 20);
    return `**${role.name}**\nID: ${role.id}\nPosition: ${role.position}\nColor: #${role.color.toString(16).padStart(6, '0')}\nHoisted: ${role.hoist ? 'yes' : 'no'}\nMentionable: ${role.mentionable ? 'yes' : 'no'}\nManaged: ${role.managed ? 'yes' : 'no'}\nPermissions: ${permissionNames.join(', ') || 'none'}`.slice(0, 1900);
  }
  if (!role) fail('That role was not found in this server.');

  if (action === 'delete') {
    assertRoleIsManageable({ guild, actor, botMember, role });
    await role.delete(`Role deleted by ${actor.id}`);
    return `Deleted role **${role.name}**.`;
  }

  if (action === 'edit') {
    assertRoleIsManageable({ guild, actor, botMember, role });
    const changes = {};
    if (input.name !== undefined) changes.name = validateName(input.name);
    if (input.color !== undefined) changes.colors = { primaryColor: validateColor(input.color) };
    if (input.hoist !== undefined) changes.hoist = validateBoolean(input.hoist, 'Hoisted');
    if (input.mentionable !== undefined) changes.mentionable = validateBoolean(input.mentionable, 'Mentionable');
    if (!Object.keys(changes).length) fail('Provide at least one role property to edit.');
    const updated = await role.edit(changes, `Role edited by ${actor.id}`);
    return `Updated role **${updated.name}**.`;
  }

  if (action === 'add' || action === 'remove') {
    const member = await resolveMember(guild, input.member);
    assertMemberIsManageable({ guild, actor, botMember, member });
    assertRoleIsManageable({ guild, actor, botMember, role, requireRolePermissions: action === 'add' });
    if (action === 'add') {
      if (member.roles.cache.has(role.id)) fail('That member already has this role.');
      await member.roles.add(role, `Role assigned by ${actor.id}`);
      return `Added **${role.name}** to <@${member.id}>.`;
    }
    if (!member.roles.cache.has(role.id)) fail('That member does not have this role.');
    await member.roles.remove(role, `Role removed by ${actor.id}`);
    return `Removed **${role.name}** from <@${member.id}>.`;
  }

  fail('Unknown role action.');
}
