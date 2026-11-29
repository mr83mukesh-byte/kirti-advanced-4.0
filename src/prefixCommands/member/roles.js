import { EmbedBuilder } from 'discord.js';
export const name = 'roles';
export const description = 'List the roles assigned to a member.';
export const category = 'Member';
export async function execute(message) {
  const member = message.mentions.members.first() ?? message.member;
  const roles = member.roles.cache.filter(role => role.id !== message.guild.id).sort((a,b) => b.position-a.position);
  const value = roles.map(role => role.toString()).join(', ') || 'No assigned roles.';
  await message.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Roles for ${member.user.username}`)
    .setDescription(value.slice(0, 4000)).setFooter({ text: `${roles.size} role(s)` })] });
}