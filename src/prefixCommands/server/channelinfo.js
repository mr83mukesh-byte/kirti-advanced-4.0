import { EmbedBuilder, ChannelType } from 'discord.js';
export const name = 'channelinfo';
export const description = 'Show details about a channel.';
export const category = 'Server';
export async function execute(message) {
  const channel = message.mentions.channels.first() ?? message.channel;
  const type = Object.entries(ChannelType).find(([, value]) => value === channel.type)?.[0] ?? String(channel.type);
  const fields = [{ name: 'Channel ID', value: channel.id, inline: true }, { name: 'Type', value: type, inline: true }];
  if ('topic' in channel && channel.topic) fields.push({ name: 'Topic', value: channel.topic.slice(0, 1024) });
  if ('parent' in channel && channel.parent) fields.push({ name: 'Category', value: channel.parent.name, inline: true });
  await message.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(channel.name ?? 'Channel info').addFields(fields)] });
}