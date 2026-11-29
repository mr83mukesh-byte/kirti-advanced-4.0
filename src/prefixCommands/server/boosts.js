import { EmbedBuilder } from 'discord.js';
export const name = 'boosts';
export const description = 'Show server boost level and count.';
export const category = 'Server';
export async function execute(message) {
  const guild = await message.guild.fetch();
  await message.reply({ embeds: [new EmbedBuilder().setColor(0xeb78b5).setTitle('Server boosts')
    .addFields({ name: 'Boost level', value: String(guild.premiumTier), inline: true },
      { name: 'Boost count', value: String(guild.premiumSubscriptionCount ?? 0), inline: true })] });
}