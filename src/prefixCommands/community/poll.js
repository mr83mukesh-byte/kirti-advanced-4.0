import { EmbedBuilder } from 'discord.js';

export const name = 'poll';
export const description = 'Create a simple emoji poll.';
export const category = 'Community';

export async function execute(message, args, client) {
  const question = args.join(' ').trim();
  if (!question) {
    await message.reply('Usage: `+poll <question>`');
    return;
  }
  if (question.length > 4096) {
    await message.reply('The poll question must be 4096 characters or fewer.');
    return;
  }
  const poll = await message.channel.send({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('📊 Poll').setDescription(question).setFooter({ text: `Started by ${message.author.tag}` })] });
  await poll.react('✅').catch(() => null);
  await poll.react('❌').catch(() => null);
}
