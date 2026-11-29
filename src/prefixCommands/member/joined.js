import { EmbedBuilder } from 'discord.js';
export const name = 'joined';
export const description = 'Show when a member joined this server.';
export const category = 'Member';
export async function execute(message) {
  const member = message.mentions.members.first() ?? message.member;
  if (!member.joinedTimestamp) return message.reply('I could not read that member join date.');
  await message.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Server join date')
    .setDescription(`<@${member.id}> joined <t:${Math.floor(member.joinedTimestamp / 1000)}:F> (<t:${Math.floor(member.joinedTimestamp / 1000)}:R>).`)] });
}