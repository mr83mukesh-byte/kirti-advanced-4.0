import { SlashCommandBuilder } from 'discord.js';
import { serverInfoPayload } from '../../prefixCommands/server/serverinfo.js';

export const category = 'Server';
export const data = new SlashCommandBuilder().setName('serverinfo').setDescription('Show information about this server.');
export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
  await interaction.reply(serverInfoPayload(interaction.guild));
}
