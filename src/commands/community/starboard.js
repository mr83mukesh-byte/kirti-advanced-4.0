import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { communityStore } from '../../database/community.js';

export const category = 'Community';
export const data = new SlashCommandBuilder()
  .setName('starboard')
  .setDescription('Configure the server starboard.')
  .addSubcommand((s) => s.setName('setup').setDescription('Set starboard channel, threshold and emoji.')
    .addChannelOption((o) => o.setName('channel').setDescription('Starboard destination').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .addIntegerOption((o) => o.setName('threshold').setDescription('Required reactions (1–20)').setRequired(true).setMinValue(1).setMaxValue(20))
    .addStringOption((o) => o.setName('emoji').setDescription('Reaction emoji').setMaxLength(32)))
  .addSubcommand((s) => s.setName('status').setDescription('Show starboard settings.'));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  if (interaction.options.getSubcommand() === 'status') {
    const s = communityStore.getSettings(interaction.guild.id);
    return interaction.reply({ ephemeral: true, content: 'Channel: ' + (s.starboardChannelId ? '<#' + s.starboardChannelId + '>' : 'Not set') + ' · Threshold: ' + s.starboardThreshold + ' · Emoji: ' + s.starboardEmoji });
  }
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required.', ephemeral: true });
  try {
    const channel = interaction.options.getChannel('channel', true);
    const threshold = interaction.options.getInteger('threshold', true);
    const emoji = interaction.options.getString('emoji') ?? '⭐';
    communityStore.saveSettings(interaction.guild.id, { starboardChannelId: channel.id, starboardThreshold: threshold, starboardEmoji: emoji });
    return interaction.reply({ ephemeral: true, content: 'Starboard configured in ' + channel + ' at ' + threshold + ' ' + emoji + ' reactions.' });
  } catch (error) {
    return interaction.reply({ ephemeral: true, content: error.message || 'Could not configure starboard.' });
  }
}
