import { SlashCommandBuilder } from 'discord.js';

export const category = 'Member';
export const data = new SlashCommandBuilder()
  .setName('userid').setDescription('Get a Discord user ID.')
  .addUserOption((option) => option.setName('user').setDescription('User; defaults to you.').setRequired(false));
export async function execute(interaction) {
  const user = interaction.options.getUser('user') ?? interaction.user;
  await interaction.reply(`${user.tag}: \`${user.id}\``);
}
