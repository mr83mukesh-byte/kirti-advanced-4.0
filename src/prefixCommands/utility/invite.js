import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';

export const name = 'invite';
export const description = 'Create or show this server invitation link.';
export const category = 'Utility';
export const botPermissions = [PermissionFlagsBits.CreateInstantInvite];

export async function execute(message, args, client) {
  const channel = message.channel;
  if (!channel?.isTextBased() || channel.isDMBased()) {
    await message.reply('This command can only be used in a server text channel.');
    return;
  }
  const invite = await channel.createInvite({ maxAge: 0, maxUses: 0, reason: `Requested by ${message.author.tag}` });
  await message.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Server Invite').setURL(invite.url).setDescription(invite.url)] });
}
