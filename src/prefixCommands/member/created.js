import { EmbedBuilder } from 'discord.js';
export const name = 'created';
export const description = 'Show when a Discord account was created.';
export const category = 'Member';
export async function execute(message) {
  const user = message.mentions.users.first() ?? message.author;
  await message.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Account creation')
    .setDescription(`<@${user.id}> created their account <t:${Math.floor(user.createdTimestamp / 1000)}:F> (<t:${Math.floor(user.createdTimestamp / 1000)}:R>).`)] });
}