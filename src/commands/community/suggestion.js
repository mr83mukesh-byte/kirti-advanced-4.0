import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { communityStore } from '../../database/community.js';
import { submitSuggestion } from '../../features/community.js';

export const category = 'Community';
export const data = new SlashCommandBuilder()
  .setName('suggestion')
  .setDescription('Submit and review server suggestions.')
  .addSubcommand((s) => s.setName('setup').setDescription('Set the suggestions channel.')
    .addChannelOption((o) => o.setName('channel').setDescription('Suggestion destination').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((s) => s.setName('submit').setDescription('Submit a suggestion for staff review.')
    .addStringOption((o) => o.setName('text').setDescription('Your suggestion').setRequired(true).setMaxLength(1800)));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  try {
    const action = interaction.options.getSubcommand();
    if (action === 'setup') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required.', ephemeral: true });
      const channel = interaction.options.getChannel('channel', true);
      communityStore.saveSettings(interaction.guild.id, { suggestionChannelId: channel.id });
      return interaction.reply({ content: 'Suggestions will be posted in ' + channel + '.', ephemeral: true });
    }
    const result = await submitSuggestion(interaction.guild, interaction.user, interaction.options.getString('text', true));
    return interaction.reply({ content: 'Suggestion #' + result.id + ' submitted for review.', ephemeral: true });
  } catch (error) {
    return interaction.reply({ content: error?.userFacing ? error.message : 'Could not submit or configure suggestions.', ephemeral: true });
  }
}
