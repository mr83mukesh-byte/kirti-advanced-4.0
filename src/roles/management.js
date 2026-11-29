import { PermissionFlagsBits } from 'discord.js';
import { emitLog } from '../logging/service.js';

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

function isOwner(guild, member) { return Boolean(guild?.ownerId && member?.id === guild.ownerId); }
function hasPermission(member, permission) { return typeof member?.permissions?.has === 'function' && member.permissions.has(permission); }

export async function resolveActorMember(guild, user) {
  if (!guild?.members?.fetch || !user?.id) fail('Could not verify your server membership. Please try again.');
  try { return await guild.members.fetch(user.id); }
  catch (error) {
    if (error?.code === 10007 || error?.code === 10013) fail('You must be a current server member to manage roles.');
    throw error;
  }
}

function assertRoleManagementContext({ guild, actor, botMember }) {
  if (!guild || !actor || !botMember) fail('This action requires a server, a verified member, and the bot member.');
  if (!isOwner(guild, actor) && !hasPermission(actor, PermissionFlagsBits.ManageRoles)
    && !hasPermission(actor, PermissionFlagsBits.Administrator)) fail('You need the Manage Roles permission to do that.');
  if (!hasPermission(botMember, PermissionFlagsBits.ManageRoles)
    && !hasPermission(botMember, PermissionFlagsBits.Administrator)) fail('I need the Manage Roles permission to do that.');
  if (!actor.roles?.highest || typeof actor.roles.highest.comparePositionTo !== 'function'
    || !botMember.roles?.highest || typeof botMember.roles.highest.comparePositionTo !== 'function') {
    fail('Could not verify role hierarchy. Please try again.');
  }
}

export function assertRoleIsManageable({ guild, actor, botMember, role, requireRolePermissions = false }) {
  assertRoleManagementContext({ guild, actor, botMember });
  if (!role) fail('That role was not found in this server.');
  if (role.id === guild.id) fail('The @everyone role cannot be managed with this command.');
  if (role.managed) fail('Integration-managed roles cannot be changed by this command.');
  if (typeof role.comparePositionTo !== 'function') fail('Could not verify the role hierarchy.');
  if (!isOwner(guild, actor) && role.comparePositionTo(actor.roles.highest) >= 0) fail('You can only manage roles below your highest role.');
  if (role.comparePositionTo(botMember.roles.highest) >= 0) fail('My highest role must be above the role you want to manage.');

  if (requireRolePermissions) {
    const roleBits = role.permissions?.bitfield;
    const actorBits = actor.permissions?.bitfield;
    if (roleBits === undefined || actorBits === undefined) fail('Could not safely verify the role’s permissions.');
    const missingBits = BigInt(roleBits) & ~BigInt(actorBits);
    const actorIsAdmin = isOwner(guild, actor) || hasPermission(actor, PermissionFlagsBits.Administrator);
    if (missingBits !== 0n && !actorIsAdmin) fail('You cannot assign a role that grants permissions you do not have.');
  }
}

export function assertMemberIsManageable({ guild, actor, botMember, member }) {
  assertRoleManagementContext({ guild, actor, botMember });
  if (!member) fail('That member was not found in this server.');
  if (isOwner(guild, member)) fail('The server owner cannot be changed with this command.');
  if (member.id === actor.id) fail('You cannot change your own roles with this command.');
  if (member.id === botMember.id) fail('I cannot change my own roles.');
  if (!member.roles?.highest || typeof member.roles.highest.comparePositionTo !== 'function') fail('Could not verify the member’s role hierarchy.');
  if (!isOwner(guild, actor) && member.roles.highest.comparePositionTo(actor.roles.highest) >= 0) fail('You can only manage members below your highest role.');
  if (member.roles.highest.comparePositionTo(botMember.roles.highest) >= 0) fail('My highest role must be above the member’s highest role.');
}

async function resolveRole(guild, input) {
  if (!guild?.roles?.fetch || !guild.roles.cache) fail('Could not access this server’s roles.');
  const id = typeof input === 'object' && input ? input.id : parseSnowflake(input);
  if (id) {
    const cached = guild.roles.cache.get(id);
    if (cached) return cached;
    try { return await guild.roles.fetch(id); }
    catch (error) { if (error?.code === 10011) return null; throw error; }
  }
  if (typeof input !== 'string') return null;
  let matches = guild.roles.cache.filter((candidate) => typeof candidate.name === 'string'
    && candidate.name.toLowerCase() === input.trim().toLowerCase());
  if (!matches.size) {
    try {
      const fetched = await guild.roles.fetch();
      matches = fetched.filter((candidate) => candidate.name.toLowerCase() === input.trim().toLowerCase());
    } catch (error) {
      if (error?.code !== 10011) throw error;
    }
  }
  if (matches.size > 1) fail('More than one role has that name; use its role ID instead.');
  return matches.first() ?? null;
}

async function resolveMember(guild, input) {
  if (!guild?.members?.fetch) fail('Could not access server members.');
  const id = typeof input === 'object' && input ? input.id : parseSnowflake(input);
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

async function logAssignment(guild, actor, member, role, operation) {
  await emitLog(guild, 'role_update', {
    title: 'Member role assignment updated',
    description: `A role was ${operation} for a member.`,
    fields: [
      { name: 'Member ID', value: member.id },
      { name: 'Role ID', value: role.id },
      { name: 'Moderator ID', value: actor.id },
    ],
  });
}

export async function executeRoleAction(action, { guild, actor, botMember }, input = {}) {
  assertRoleManagementContext({ guild, actor, botMember });
  if (action === 'create') {
    const name = validateName(input.name);
    const color = validateColor(input.color);
    const role = await guild.roles.create({ name, ...(color === undefined ? {} : { color }) });
    return `Created role **${role.name}** (<@&${role.id}>).`;
  }
  if (action === 'list') {
    if (!guild.roles?.cache) fail('Could not access this server’s roles.');
    const roles = [...guild.roles.cache.values()].sort((left, right) => right.position - left.position)
      .map((role) => `• ${role.name} — ID: ${role.id}${role.managed ? ' (managed)' : ''}`);
    return (roles.join('\n') || 'No roles found.').slice(0, 1900);
  }

  const role = await resolveRole(guild, input.role);
  if (action === 'info') {
    if (!role) fail('That role was not found in this server.');
    const permissionNames = role.permissions?.toArray?.().slice(0, 20) ?? [];
    const color = Number.isInteger(role.color) ? role.color : 0;
    return `**${role.name}**\nID: ${role.id}\nPosition: ${role.position}\nColor: #${color.toString(16).padStart(6, '0')}\nHoisted: ${role.hoist ? 'yes' : 'no'}\nMentionable: ${role.mentionable ? 'yes' : 'no'}\nManaged: ${role.managed ? 'yes' : 'no'}\nPermissions: ${permissionNames.join(', ') || 'none'}`.slice(0, 1900);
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
    if (input.color !== undefined) changes.color = validateColor(input.color);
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
    if (!member.roles?.cache || typeof member.roles.add !== 'function' || typeof member.roles.remove !== 'function') fail('Could not safely access the member’s roles.');
    if (action === 'add') {
      if (member.roles.cache.has(role.id)) fail('That member already has this role.');
      await member.roles.add(role, `Role assigned by ${actor.id}`);
      await logAssignment(guild, actor, member, role, 'added');
      return `Added **${role.name}** to <@${member.id}>.`;
    }
    if (!member.roles.cache.has(role.id)) fail('That member does not have this role.');
    await member.roles.remove(role, `Role removed by ${actor.id}`);
    await logAssignment(guild, actor, member, role, 'removed');
    return `Removed **${role.name}** from <@${member.id}>.`;
  }
  fail('Unknown role action.');
}
