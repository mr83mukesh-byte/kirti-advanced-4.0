import { PermissionFlagsBits } from 'discord.js';
import { executeRoleAction } from '../../roles/management.js';

export const name = 'role';
export const description = 'Manage roles. Usage: +role create|delete|edit|add|remove|info|list';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageRoles];
export const botPermissions = [PermissionFlagsBits.ManageRoles];

function parseBoolean(value, label) {
  if (['on', 'true', 'yes'].includes(value?.toLowerCase())) return true;
  if (['off', 'false', 'no'].includes(value?.toLowerCase())) return false;
  throw Object.assign(new Error(`${label} must be on or off.`), { userFacing: true });
}

function parseEditArguments(args) {
  const result = {};
  for (let index = 0; index < args.length;) {
    const key = args[index++]?.toLowerCase();
    if (!['name', 'color', 'hoist', 'mentionable'].includes(key) || index >= args.length) {
      throw Object.assign(new Error('Use edit options as name <text>, color <#hex>, hoist on|off, or mentionable on|off.'), { userFacing: true });
    }
    if (key === 'name') {
      result.name = args[index++];
      while (index < args.length && !['name', 'color', 'hoist', 'mentionable'].includes(args[index].toLowerCase())) result.name += ` ${args[index++]}`;
    } else if (key === 'hoist' || key === 'mentionable') result[key] = parseBoolean(args[index++], key);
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
      const colorIndex = rest.findIndex((value) => value.toLowerCase() === '--color');
      if (colorIndex >= 0 && colorIndex + 1 >= rest.length) throw Object.assign(new Error('Provide a color after --color.'), { userFacing: true });
      input.name = (colorIndex >= 0 ? rest.slice(0, colorIndex) : rest).join(' ');
      if (colorIndex >= 0) input.color = rest[colorIndex + 1];
    } else if (action === 'edit') {
      input = { role: rest[0], ...parseEditArguments(rest.slice(1)) };
    } else if (['delete', 'info'].includes(action)) input.role = rest[0];
    else if (['add', 'remove'].includes(action)) [input.member, input.role] = rest;
    else if (action !== 'list') throw Object.assign(new Error('Usage: +role create <name> [--color #hex], delete <role>, edit <role> <options>, add|remove <member> <role>, info <role>, or list.'), { userFacing: true });

    const result = await executeRoleAction(action, {
      guild: message.guild,
      actor: message.member,
      botMember: message.guild.members.me,
    }, input);
    return message.reply({ content: result, allowedMentions: { parse: [] } });
  } catch (error) {
    if (!error?.userFacing) console.error('[KIRTI] Prefix role command failed:', error);
    return message.reply(error?.userFacing ? error.message : 'Role management failed. Check my permissions, role positions, and try again.')
      .catch((replyError) => console.error('[KIRTI] Could not send role command response:', replyError));
  }
}
