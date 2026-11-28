import { PermissionFlagsBits } from 'discord.js';

export const name = 'invite';
export const description = 'Create or show this server invitation link.';
export const category = 'Utility';
export const botPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.CreateInstantInvite, PermissionFlagsBits.SendMessages];
export async function execute(message) {
  const channel = message.channel;
  if (!channel?.isTextBased() || channel.isDMBased()) { await message.reply('This command can only be used in a server text channel.'); return; }
  const invite = await channel.createInvite({ maxAge: 0, maxUses: 0, reason: `Requested by ${message.author.tag}` });
  await message.reply(`Server invite: ${invite.url}`);
}
