import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';

export const name = 'embed';
export const description = 'Send a simple titled embed.';
export const category = 'Utility';
export const userPermissions = [PermissionFlagsBits.ManageMessages];
export const botPermissions = [PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];

export async function execute(message, args) {
  const [title, ...descriptionParts] = args.join(' ').split('|');
  const cleanTitle = title?.trim();
  const description = descriptionParts.join('|').trim();
  if (!cleanTitle || !description) {
    await message.reply('Usage: `+embed <title> | <description>`');
    return;
  }
  if (cleanTitle.length > 256 || description.length > 4096) {
    await message.reply('Title must be 256 characters or fewer and description must be 4096 characters or fewer.');
    return;
  }
  await message.channel.send({
    embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(cleanTitle).setDescription(description)],
    allowedMentions: { parse: [] },
  });
}
