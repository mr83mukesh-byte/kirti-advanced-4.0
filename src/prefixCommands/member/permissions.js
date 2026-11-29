import { EmbedBuilder } from 'discord.js';
export const name = 'permissions';
export const description = 'Show a member’s effective server permissions.';
export const category = 'Member';
export async function execute(message) {
  const member = message.mentions.members.first() ?? message.member;
  const permissions = member.permissions.toArray();
  const value = permissions.length ? permissions.map(item => '`' + item + '`').join(', ') : 'No permissions.';
  await message.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Permissions: ${member.user.username}`)
    .setDescription(value.slice(0, 4000))] });
}