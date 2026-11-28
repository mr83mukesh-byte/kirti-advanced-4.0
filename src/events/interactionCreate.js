import { MessageFlags } from 'discord.js';

export const name = 'interactionCreate';

export async function execute(client, interaction) {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands?.get(interaction.commandName);
  if (!command) {
    await interaction.reply({
      content: 'This command is not available right now. Please try again later.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  try {
    await command.execute(interaction, client);
  } catch (error) {
    console.error(`[KIRTI] Command /${interaction.commandName} failed:`, error);
    const response = {
      content: 'The command failed unexpectedly. Please try again later.',
      flags: MessageFlags.Ephemeral,
    };

    if (interaction.deferred || interaction.replied) await interaction.followUp(response);
    else await interaction.reply(response);
  }
}
