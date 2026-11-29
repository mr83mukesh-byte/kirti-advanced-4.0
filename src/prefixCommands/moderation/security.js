import { PermissionFlagsBits } from 'discord.js';
import { securityStore } from '../../database/security.js';

export const name = 'security';
export const description = 'Configure anti-spam, anti-link, anti-invite and raid alerts.';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageGuild];

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'status', ...values] = args;
  try {
    if (action === 'status') {
      const s = securityStore.get(message.guild.id);
      return message.reply([
        '**KIRTI Security**',
        'Anti-spam: **' + (s.antiSpam ? 'ON' : 'OFF') + '** · Anti-links: **' + (s.antiLinks ? 'ON' : 'OFF') + '** · Anti-invites: **' + (s.antiInvites ? 'ON' : 'OFF') + '**',
        'Account age: **' + s.minAccountAgeDays + ' days** · Raid alert: **' + s.raidJoinThreshold + ' joins / ' + s.raidWindowSeconds + 's**',
        'Alert channel: ' + (s.alertChannelId ? '<#' + s.alertChannelId + '>' : 'Not set'),
        'Filters are off by default. Account-age and raid checks only alert staff.',
      ].join('\n'));
    }
    if (action === 'toggle') {
      const keyMap = { spam: 'antiSpam', links: 'antiLinks', invites: 'antiInvites' };
      const key = keyMap[values[0]?.toLowerCase()];
      if (!key || !['on', 'off'].includes(values[1]?.toLowerCase())) return message.reply('Usage: +security toggle spam|links|invites on|off');
      const settings = securityStore.save(message.guild.id, { [key]: values[1].toLowerCase() === 'on' });
      return message.reply(key + ' is now **' + (settings[key] ? 'ON' : 'OFF') + '**.');
    }
    if (action === 'account-age') {
      const days = Number(values[0]);
      if (!Number.isInteger(days) || days < 0 || days > 365) return message.reply('Usage: +security account-age <0-365>');
      securityStore.save(message.guild.id, { minAccountAgeDays: days });
      return message.reply(days ? 'Accounts younger than ' + days + ' days will be flagged.' : 'Account-age alerts disabled.');
    }
    if (action === 'raid-threshold') {
      const joins = Number(values[0]), seconds = Number(values[1]);
      securityStore.save(message.guild.id, { raidJoinThreshold: joins, raidWindowSeconds: seconds });
      return message.reply('Raid alerts set to ' + joins + ' joins within ' + seconds + ' seconds.');
    }
    if (action === 'alert-channel') {
      const id = values[0]?.match(/^<#(\d{17,20})>$/)?.[1] ?? values[0] ?? null;
      securityStore.save(message.guild.id, { alertChannelId: id });
      return message.reply(id ? 'Security alerts will be sent to <#' + id + '>.' : 'Security alert channel cleared.');
    }
    return message.reply('Usage: +security status|toggle|account-age|raid-threshold|alert-channel');
  } catch (error) {
    return message.reply(error instanceof RangeError || error instanceof TypeError ? error.message : 'Could not save security settings.');
  }
}
