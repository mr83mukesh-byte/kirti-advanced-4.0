import { PermissionFlagsBits } from 'discord.js';

export const name = 'say';
export const description = 'Send a plain-text message as KIRTI.';
export const category = 'Utility';
export const userPermissions = [PermissionFlagsBits.ManageMessages];
export const botPermissions = [PermissionFlagsBits.SendMessages];

export async function execute(message, args) {
  const content = args.join(' ').trim();
  if (!content) {
    await message.reply('Usage: `+say <message>`');
    return;
  }
  if (content.length > 2000) {
    await message.reply('Message must be 2000 characters or fewer.');
    return;
  }
  await message.channel.send({ content, allowedMentions: { parse: [] } });
}
