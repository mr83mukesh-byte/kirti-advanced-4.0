import { MessageFlags } from 'discord.js';
import { handleTicketButton } from '../features/tickets.js';
import { handleReactionRoleButton } from '../features/serverManagement.js';
import { handleGiveawayButton, handleSuggestionButton } from '../features/community.js';

export const name = 'interactionCreate';
export async function execute(client, interaction) {
  if (interaction.isButton() && interaction.customId.startsWith('kirti:ticket:')) {
    await handleTicketButton(interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith('kirti:role:')) {
    await handleReactionRoleButton(interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith('kirti:suggestion:')) {
    await handleSuggestionButton(interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith('kirti:giveaway:')) {
    await handleGiveawayButton(interaction);
    return;
  }
  if (interaction.isAutocomplete()) {
    const autocompleteCommand = client.commands?.get(interaction.commandName);
    if (typeof autocompleteCommand?.autocomplete !== 'function') {
      await interaction.respond([]);
      return;
    }
    try {
      await autocompleteCommand.autocomplete(interaction, client);
    } catch (error) {
      console.error('[KIRTI] Autocomplete /' + interaction.commandName + ' failed:', error);
      if (!interaction.responded) await interaction.respond([]);
    }
    return;
  }
  if (!interaction.isChatInputCommand()) return;
  const command = client.commands?.get(interaction.commandName);
  if (!command) {
    await interaction.reply({ content: 'This command is not available right now. Please try again later.', flags: MessageFlags.Ephemeral });
    return;
  }
  const userPermissions = command.userPermissions ?? [];
  const botPermissions = command.botPermissions ?? [];
  if (!Array.isArray(userPermissions) || !Array.isArray(botPermissions)) {
    await interaction.reply({ content: 'This command is configured incorrectly.', flags: MessageFlags.Ephemeral });
    return;
  }
  if (userPermissions.length && !interaction.memberPermissions?.has(userPermissions)) {
    await interaction.reply({ content: 'You do not have the required permissions to use this command.', flags: MessageFlags.Ephemeral });
    return;
  }
  if (botPermissions.length && !interaction.appPermissions?.has(botPermissions)) {
    await interaction.reply({ content: 'I do not have the required permissions to run this command in this channel.', flags: MessageFlags.Ephemeral });
    return;
  }
  try { await command.execute(interaction, client); }
  catch (error) {
    console.error('[KIRTI] Command /' + interaction.commandName + ' failed:', error);
    const response = { content: 'The command failed unexpectedly. Please try again later.', flags: MessageFlags.Ephemeral };
    if (interaction.deferred || interaction.replied) await interaction.followUp(response);
    else await interaction.reply(response);
  }
}
