import { PermissionFlagsBits } from 'discord.js';
import { automodProfileStore } from '../../database/security.js';
import { AUTOMOD_PROFILES } from '../../moderation/automodProfiles.js';

export const name = 'am-ip-address-links';
export const description = 'Configure the Raw IP address links AutoMod filter.';
export const category = 'AutoMod';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export async function execute(message, args) {
  const [action = 'status'] = args;
  if (!['on', 'off', 'status'].includes(action)) return message.reply('Usage: +am-ip-address-links on|off|status');
  const profile = AUTOMOD_PROFILES['ip-address-links'];
  if (action === 'status') return message.reply(`**${profile.label}** is **${automodProfileStore.isEnabled(message.guild.id, profile.key) ? 'ON' : 'OFF'}**.`);
  const enabled = action === 'on';
  automodProfileStore.setEnabled(message.guild.id, profile.key, enabled);
  return message.reply(`**${profile.label}** is now **${enabled ? 'ON' : 'OFF'}**.`);
}
