import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { communityStore } from '../../database/community.js';
import { endGiveaway, startGiveaway } from '../../features/community.js';

export const category = 'Community';
export const data = new SlashCommandBuilder()
  .setName('giveaway')
  .setDescription('Create and manage timed giveaways.')
  .addSubcommand((s) => s.setName('start').setDescription('Start a giveaway.')
    .addChannelOption((o) => o.setName('channel').setDescription('Giveaway channel').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .addStringOption((o) => o.setName('prize').setDescription('Prize description').setRequired(true).setMaxLength(200))
    .addIntegerOption((o) => o.setName('minutes').setDescription('Duration in minutes (1–10080)').setRequired(true).setMinValue(1).setMaxValue(10080)))
  .addSubcommand((s) => s.setName('end').setDescription('End a giveaway early.')
    .addIntegerOption((o) => o.setName('id').setDescription('Giveaway ID').setRequired(true).setMinValue(1)))
  .addSubcommand((s) => s.setName('status').setDescription('Show giveaway status.')
    .addIntegerOption((o) => o.setName('id').setDescription('Giveaway ID').setRequired(true).setMinValue(1)));

export async function execute(interaction, client) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  try {
    const action = interaction.options.getSubcommand();
    if (action === 'start') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required to start giveaways.', ephemeral: true });
      const channel = interaction.options.getChannel('channel', true);
      const result = await startGiveaway(interaction.guild, channel, interaction.options.getString('prize', true), interaction.options.getInteger('minutes', true), interaction.user.id);
      return interaction.reply({ content: 'Giveaway #' + result.id + ' started. It ends <t:' + Math.floor(Date.parse(result.endsAt) / 1000) + ':R>.', ephemeral: true });
    }
    const id = interaction.options.getInteger('id', true);
    const giveaway = communityStore.getGiveaway(id);
    if (!giveaway || giveaway.guild_id !== interaction.guild.id) return interaction.reply({ content: 'Giveaway not found in this server.', ephemeral: true });
    if (action === 'status') {
      return interaction.reply({ ephemeral: true, content: 'Giveaway #' + id + ' · ' + giveaway.prize + ' · Status: ' + giveaway.status + ' · Entries: ' + communityStore.countGiveawayEntries(id) + ' · Ends: ' + giveaway.ends_at });
    }
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required to end giveaways.', ephemeral: true });
    if (giveaway.status !== 'pending') return interaction.reply({ content: 'This giveaway has already ended or is ending.', ephemeral: true });
    await endGiveaway(client, id);
    return interaction.reply({ content: 'Giveaway #' + id + ' ended.', ephemeral: true });
  } catch (error) {
    return interaction.reply({ content: error?.userFacing ? error.message : 'Giveaway action failed.', ephemeral: true });
  }
}
