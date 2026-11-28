import { PermissionFlagsBits } from 'discord.js';

export const name = 'poll';
export const description = 'Create a simple emoji poll.';
export const category = 'Community';
export const botPermissions = [PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions];
export async function execute(message, args) {
  const question = args.join(' ').trim();
  if (!question) { await message.reply('Usage: `+poll <question>`'); return; }
  if (question.length > 4096) { await message.reply('The poll question must be 4096 characters or fewer.'); return; }
  const poll = await message.channel.send({ embeds: [{ color: 0x5865f2, title: '📊 Poll', description: question, footer: { text: `Started by ${message.author.tag}` } }] });
  await poll.react('✅');
  await poll.react('❌');
}
