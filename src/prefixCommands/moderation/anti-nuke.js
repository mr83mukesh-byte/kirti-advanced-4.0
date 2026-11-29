import { PermissionFlagsBits } from 'discord.js';
import { antiNukeStore } from '../../database/antiNuke.js';

export const name = 'anti-nuke';
export const description = 'Configure audit-log Anti-Nuke monitoring and trusted users.';
export const category = 'Moderation';
// Permission checks are handled inside execute so the configured bot owner can
// manage Anti-Nuke in any server, while ordinary users still need ManageGuild.
export const userPermissions = [];

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'status', ...values] = args;
  const configuredOwnerId = process.env.KIRTI_OWNER_ID ?? '';
  const isBotOwner = /^\d{17,20}$/.test(configuredOwnerId) && message.author.id === configuredOwnerId;
  if (action === 'owner') {
    if (!isBotOwner) return message.reply('Only the configured KIRTI bot owner can use owner controls.');
    const [ownerAction] = values;
    if (ownerAction === 'status') {
      const s = antiNukeStore.get(message.guild.id);
      return message.reply('Anti-Nuke in this server: **' + (s.enabled ? 'ON' : 'OFF') + '**.');
    }
    if (ownerAction === 'on' && !message.guild.members.me?.permissions?.has(PermissionFlagsBits.ViewAuditLog)) return message.reply('I need View Audit Log permission before Anti-Nuke can be enabled.');
    if (ownerAction === 'on' || ownerAction === 'off') {
      const s = antiNukeStore.save(message.guild.id, { enabled: ownerAction === 'on' });
      return message.reply('Bot-owner control: Anti-Nuke is now **' + (s.enabled ? 'ON' : 'OFF') + '** in **' + message.guild.name + '**.');
    }
    return message.reply('Usage: +anti-nuke owner on|off|status');
  }
  if (!message.guild.members.me?.permissions?.has(PermissionFlagsBits.ViewAuditLog)) {
    return message.reply('I need View Audit Log permission to monitor Anti-Nuke actions.');
  }\n  if (!isBotOwner && !message.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
    return message.reply('You need Manage Server permission to configure Anti-Nuke.');
  }
  try {
    if (action === 'status') {
      const s = antiNukeStore.get(message.guild.id);
      return message.reply([
        '**KIRTI Anti-Nuke:** ' + (s.enabled ? '**ENABLED**' : '**DISABLED**'),
        'Threshold: ' + s.threshold + ' actions / ' + s.windowSeconds + ' seconds',
        'Timeout: ' + s.timeoutMinutes + ' minutes',
        'Alert channel: ' + (s.alertChannelId ? '<#' + s.alertChannelId + '>' : 'Not set'),
        'Trusted users: ' + antiNukeStore.listTrusted(message.guild.id).length,
      ].join('\n'));
    }
    if (action === 'enable' && !message.guild.members.me?.permissions?.has(PermissionFlagsBits.ViewAuditLog)) return message.reply('I need View Audit Log permission before Anti-Nuke can be enabled.');
    if (action === 'enable' || action === 'disable') {
      const s = antiNukeStore.save(message.guild.id, { enabled: action === 'enable' });
      return message.reply('Anti-Nuke is now **' + (s.enabled ? 'ENABLED' : 'DISABLED') + '**.');
    }
    if (action === 'config') {
      const [threshold, windowSeconds, timeoutMinutes] = values.map(Number);
      const s = antiNukeStore.save(message.guild.id, { threshold, windowSeconds, timeoutMinutes });
      return message.reply('Saved: ' + s.threshold + ' actions / ' + s.windowSeconds + ' seconds; timeout ' + s.timeoutMinutes + ' minutes.');
    }
    if (action === 'alert-channel') {
      const id = values[0]?.match(/^<#(\d{17,20})>$/)?.[1] ?? values[0] ?? null;
      antiNukeStore.save(message.guild.id, { alertChannelId: id });
      return message.reply(id ? 'Anti-Nuke alerts will be sent to <#' + id + '>.' : 'Anti-Nuke alert channel cleared.');
    }
    if (action === 'trust-add' || action === 'trust-remove') {
      const id = values[0]?.match(/^<@!?(\d{17,20})>$/)?.[1] ?? values[0];
      if (!/^\d{17,20}$/.test(id ?? '')) return message.reply('Provide a user mention or numeric Discord user ID.');
      if (action === 'trust-add') {
        if (id === message.guild.ownerId) return message.reply('The server owner is already trusted.');
        antiNukeStore.addTrusted(message.guild.id, id, message.author.id);
        return message.reply('Added <@' + id + '> to the trusted list.');
      }
      return message.reply(antiNukeStore.removeTrusted(message.guild.id, id) ? 'Removed <@' + id + '> from the trusted list.' : 'That user was not trusted.');
    }
    if (action === 'trust-list') {
      const ids = antiNukeStore.listTrusted(message.guild.id);
      return message.reply(ids.length ? ids.map((id) => '<@' + id + '> — ' + id).join('\n').slice(0, 1900) : 'No trusted users configured.');
    }
    return message.reply('Usage: +anti-nuke status|enable|disable|config <threshold 2-10> <window 5-120> <timeout 0-60>|alert-channel <channel-id>|trust-add <user-id>|trust-remove <user-id>|trust-list');
  } catch (error) {
    return message.reply(error instanceof RangeError || error instanceof TypeError ? error.message : 'Could not update Anti-Nuke settings.');
  }
}
