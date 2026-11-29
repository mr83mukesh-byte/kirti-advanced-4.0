import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { communityStore } from '../../database/community.js';
import { submitSuggestion } from '../../features/community.js';

export const name = 'suggestion';
export const description = 'Submit a suggestion or configure the suggestion channel.';
export const category = 'Community';

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'submit', ...values] = args;
  try {
    if (action === 'setup') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const channelId = values[0]?.match(/^<#(\d{17,20})>$/)?.[1] ?? values[0];
      const channel = await message.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) return message.reply('Provide a text channel mention or ID.');
      communityStore.saveSettings(message.guild.id, { suggestionChannelId: channel.id });
      return message.reply('Suggestions will be posted in ' + channel + '.');
    }
    const result = await submitSuggestion(message.guild, message.author, values.join(' ') || args.join(' '));
    return message.reply('Suggestion #' + result.id + ' submitted for review.');
  } catch (error) {
    return message.reply(error?.userFacing ? error.message : 'Could not submit or configure suggestions.');
  }
}
