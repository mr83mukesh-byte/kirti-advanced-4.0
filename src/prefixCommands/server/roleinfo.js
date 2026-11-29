import { EmbedBuilder } from 'discord.js';
export const name = 'roleinfo';
export const description = 'Show information about a server role.';
export const category = 'Server';
export async function execute(message, args) {
  const role = message.mentions.roles.first() ?? message.guild.roles.cache.get(args[0]);
  if (!role) return message.reply('Usage: +roleinfo @role or +roleinfo <role-id>');
  await message.reply({ embeds: [new EmbedBuilder().setColor(role.color || 0x5865f2).setTitle(role.name)
    .addFields({ name: 'Role ID', value: role.id, inline: true }, { name: 'Members', value: String(role.members.size), inline: true },
      { name: 'Position', value: String(role.position), inline: true }, { name: 'Mentionable', value: role.mentionable ? 'Yes' : 'No', inline: true },
      { name: 'Hoisted', value: role.hoist ? 'Yes' : 'No', inline: true }, { name: 'Created', value: `<t:${Math.floor(role.createdTimestamp/1000)}:R>`, inline: true })] });
}