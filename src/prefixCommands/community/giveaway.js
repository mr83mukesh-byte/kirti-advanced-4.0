import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { communityStore } from '../../database/community.js';
import { endGiveaway, startGiveaway } from '../../features/community.js';

export const name = 'giveaway';
export const description = 'Start, end and inspect giveaways.';
export const category = 'Community';

export async function execute(message, args, client) {
  if (!message.guild) return;
  const [action = 'status', ...values] = args;
  try {
    if (action === 'start') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const channelId = values.shift()?.match(/^<#(\d{17,20})>$/)?.[1] ?? values[0];
      if (values[0]?.match(/^<#(\d{17,20})>$/)) values.shift();
      else if (channelId) values.shift();
      const minutes = Number(values.shift());
      const prize = values.join(' ');
      const channel = await message.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) return message.reply('Usage: +giveaway start <channel> <minutes> <prize>');
      const result = await startGiveaway(message.guild, channel, prize, minutes, message.author.id);
      return message.reply('Giveaway #' + result.id + ' started.');
    }
    const id = Number(values[0]);
    const giveaway = communityStore.getGiveaway(id);
    if (!giveaway || giveaway.guild_id !== message.guild.id) return message.reply('Giveaway not found.');
    if (action === 'status') return message.reply('Giveaway #' + id + ' · ' + giveaway.prize + ' · ' + giveaway.status + ' · ' + communityStore.countGiveawayEntries(id) + ' entries.');
    if (action === 'end') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      if (giveaway.status !== 'pending') return message.reply('This giveaway has already ended.');
      await endGiveaway(client, id);
      return message.reply('Giveaway #' + id + ' ended.');
    }
    return message.reply('Usage: +giveaway start <channel> <minutes> <prize>|status <id>|end <id>');
  } catch (error) {
    return message.reply(error?.userFacing ? error.message : 'Giveaway action failed.');
  }
}
