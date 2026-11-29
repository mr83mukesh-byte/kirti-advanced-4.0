import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { communityStore } from '../../database/community.js';

export const name = 'starboard';
export const description = 'Configure starboard channel, emoji and threshold.';
export const category = 'Community';

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'status', ...values] = args;
  if (action === 'status') {
    const s = communityStore.getSettings(message.guild.id);
    return message.reply('Starboard: ' + (s.starboardChannelId ? '<#' + s.starboardChannelId + '>' : 'Off') + ' · Threshold: ' + s.starboardThreshold + ' · Emoji: ' + s.starboardEmoji);
  }
  if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
  try {
    const channelId = values[0]?.match(/^<#(\d{17,20})>$/)?.[1] ?? values[0];
    const threshold = Number(values[1]);
    const emoji = values[2] || '⭐';
    const channel = await message.guild.channels.fetch(channelId).catch(() => null);
    if (!channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) return message.reply('Usage: +starboard setup <channel> <threshold> [emoji]');
    communityStore.saveSettings(message.guild.id, { starboardChannelId: channel.id, starboardThreshold: threshold, starboardEmoji: emoji });
    return message.reply('Starboard configured in ' + channel + '.');
  } catch (error) {
    return message.reply(error.message || 'Could not configure starboard.');
  }
}
