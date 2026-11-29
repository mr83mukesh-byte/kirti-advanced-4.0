import { PermissionFlagsBits } from 'discord.js';
import { executeRoleAction, resolveActorMember } from '../../roles/management.js';

export const name = 'role';
export const description = 'Manage roles. Usage: +role create|delete|edit|add|remove|info|list';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageRoles];
export const botPermissions = [PermissionFlagsBits.ManageRoles];

const EDIT_KEYS = new Set(['name', 'color', 'hoist', 'mentionable']);

function usageError(message = 'Usage: +role create <name> [--color #hex], delete <role>, edit <role> <options>, add|remove <member> <role>, info <role>, or list.') {
  return Object.assign(new Error(message), { userFacing: true });
}

function parseBoolean(value, label) {
  if (typeof value !== 'string') throw usageError(`${label} must be on or off.`);
  const normalized = value.toLowerCase();
  if (['on', 'true', 'yes'].includes(normalized)) return true;
  if (['off', 'false', 'no'].includes(normalized)) return false;
  throw usageError(`${label} must be on or off.`);
}

function parseEditArguments(args) {
  const result = {};
  for (let index = 0; index < args.length;) {
    const key = args[index]?.toLowerCase();
    if (!EDIT_KEYS.has(key) || result[key] !== undefined || index + 1 >= args.length) throw usageError('Use each edit option once: name <text>, color <#hex>, hoist on|off, mentionable on|off.');
    index += 1;
    if (key === 'name') {
      const nameParts = [];
      while (index < args.length && !EDIT_KEYS.has(args[index].toLowerCase())) nameParts.push(args[index++]);
      if (!nameParts.length) throw usageError('Provide a name after `name`.');
      result.name = nameParts.join(' ');
      continue;
    }
    if (key === 'hoist' || key === 'mentionable') result[key] = parseBoolean(args[index++], key);
    else result.color = args[index++];
  }
  return result;
}

export async function execute(message, args) {
  if (!message.guild) return;
  try {
    const [action, ...rest] = args;
    let input = {};
    if (action === 'create') {
      const colorIndex = rest.findIndex((value) => typeof value === 'string' && value.toLowerCase() === '--color');
      if (colorIndex >= 0 && (colorIndex + 1 >= rest.length || colorIndex !== rest.length - 2)) throw usageError('Use `+role create <name> [--color #hex]`.');
      input.name = (colorIndex >= 0 ? rest.slice(0, colorIndex) : rest).join(' ');
      if (colorIndex >= 0) input.color = rest[colorIndex + 1];
    } else if (action === 'edit') {
      if (!rest[0]) throw usageError();
      input = { role: rest[0], ...parseEditArguments(rest.slice(1)) };
    } else if (['delete', 'info'].includes(action)) input.role = rest[0];
    else if (['add', 'remove'].includes(action)) {
      if (rest.length !== 2) throw usageError();
      [input.member, input.role] = rest;
    } else if (action !== 'list') throw usageError();

    const actor = await resolveActorMember(message.guild, message.author);
    const result = await executeRoleAction(action, {
      guild: message.guild,
      actor,
      botMember: message.guild.members.me,
    }, input);
    return message.reply({ content: result, allowedMentions: { parse: [] } });
  } catch (error) {
    if (!error?.userFacing) console.error('[KIRTI] Prefix role command failed:', error);
    return message.reply(error?.userFacing ? error.message : 'Role management failed. Check my permissions, role positions, and try again.')
      .catch((replyError) => console.error('[KIRTI] Could not send role command response:', replyError));
  }
}
