import { EmbedBuilder } from 'discord.js';

export const name = 'userinfo';
export const description = 'Show information about a user.';
export const category = 'Member';

export async function execute(message, args, client) {
  const member = message.mentions.members.first()
    ?? (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null) : message.member);
  if (!member) {
    await message.reply('Could not find that member. Mention them or provide a valid user ID.');
    return;
  }
  const embed = new EmbedBuilder()
    .setColor(member.displayHexColor === '#000000' ? 0x5865f2 : member.displayHexColor)
    .setTitle(member.user.tag)
    .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
    .addFields(
      { name: 'User ID', value: member.id, inline: true },
      { name: 'Joined', value: member.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Unknown', inline: true },
      { name: 'Account created', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
    );
  await message.reply({ embeds: [embed] });
}
