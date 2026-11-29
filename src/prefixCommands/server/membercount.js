import { EmbedBuilder } from 'discord.js';
export const name = 'membercount';
export const description = 'Show the server member count.';
export const category = 'Server';
export async function execute(message) {
  const guild = message.guild;
  await message.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Member count')
    .setDescription(`This server currently has **${guild.memberCount.toLocaleString()}** members.`)] });
}