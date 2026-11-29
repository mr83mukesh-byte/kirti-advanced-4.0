import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { communityStore } from '../../database/community.js';

export const name = 'birthday';
export const description = 'Register birthdays and configure birthday announcements.';
export const category = 'Community';

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'set', ...values] = args;
  try {
    if (action === 'set') {
      const raw = values[0];
      const match = raw?.match(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
      if (!match) return message.reply('Usage: +birthday set MM-DD');
      communityStore.setBirthday(message.guild.id, message.author.id, Number(match[1]), Number(match[2]));
      return message.reply('Birthday saved as ' + raw + '.');
    }
    if (action === 'channel') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const channelId = values[0]?.match(/^<#(\d{17,20})>$/)?.[1] ?? values[0];
      const channel = await message.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) return message.reply('Provide a text channel mention or ID.');
      communityStore.saveSettings(message.guild.id, { birthdayChannelId: channel.id });
      return message.reply('Birthday announcements will be posted in ' + channel + '.');
    }
    if (action === 'list') {
      const rows = communityStore.listBirthdays(message.guild.id);
      return message.reply(rows.length ? rows.map((row) => '<@' + row.member_id + '> — ' + String(row.month).padStart(2, '0') + '-' + String(row.day).padStart(2, '0')).join('\n') : 'No birthdays registered.');
    }
    return message.reply('Usage: +birthday set MM-DD|channel <channel>|list');
  } catch (error) {
    return message.reply(error.message || 'Birthday action failed.');
  }
}
