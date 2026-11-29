import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { ticketStore } from '../../database/tickets.js';
import { closeTicket, createTicket } from '../../features/tickets.js';

export const category = 'Community';
export const botPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];

export const data = new SlashCommandBuilder()
  .setName('ticket')
  .setDescription('Create and manage private support tickets.')
  .addSubcommand((s) => s.setName('setup').setDescription('Configure ticket staff, category and transcript channel.')
    .addRoleOption((o) => o.setName('staff_role').setDescription('Role allowed to view and manage tickets').setRequired(true))
    .addChannelOption((o) => o.setName('category').setDescription('Optional category for ticket channels').addChannelTypes(ChannelType.GuildCategory))
    .addChannelOption((o) => o.setName('transcript_channel').setDescription('Optional transcript destination').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((s) => s.setName('panel').setDescription('Post a public ticket creation panel.')
    .addChannelOption((o) => o.setName('channel').setDescription('Panel destination').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((s) => s.setName('open').setDescription('Open a private support ticket.'))
  .addSubcommand((s) => s.setName('close').setDescription('Close this ticket and save its transcript.'))
  .addSubcommand((s) => s.setName('list').setDescription('List open tickets.'));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  const action = interaction.options.getSubcommand();
  try {
    if (action === 'setup') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required for ticket setup.', ephemeral: true });
      const role = interaction.options.getRole('staff_role', true);
      const category = interaction.options.getChannel('category');
      const transcript = interaction.options.getChannel('transcript_channel');
      ticketStore.saveSettings(interaction.guild.id, { staffRoleId: role.id, categoryId: category?.id ?? null, transcriptChannelId: transcript?.id ?? null });
      return interaction.reply({ content: 'Ticket settings saved. Staff role: ' + role + (category ? ' · Category: ' + category.name : '') + (transcript ? ' · Transcripts: ' + transcript : ''), ephemeral: true });
    }
    if (action === 'panel') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required to post a ticket panel.', ephemeral: true });
      const channel = interaction.options.getChannel('channel') ?? interaction.channel;
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('kirti:ticket:open').setLabel('Create a ticket').setStyle(ButtonStyle.Primary));
      const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Need help?').setDescription('Press the button below to create a private support channel with the server team.');
      await channel.send({ embeds: [embed], components: [row] });
      ticketStore.saveSettings(interaction.guild.id, { panelChannelId: channel.id });
      return interaction.reply({ content: 'Ticket panel posted in ' + channel + '.', ephemeral: true });
    }
    if (action === 'open') {
      await interaction.deferReply({ ephemeral: true });
      const channel = await createTicket(interaction.guild, interaction.user);
      return interaction.editReply('Your ticket has been created: ' + channel + '.');
    }
    if (action === 'close') {
      await interaction.deferReply({ ephemeral: true });
      await closeTicket(interaction.channel, interaction.user);
      return interaction.editReply('Ticket closed and transcript saved.');
    }
    if (action === 'list') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required to list all open tickets.', ephemeral: true });
      const tickets = ticketStore.listOpen(interaction.guild.id);
      const lines = tickets.map((item) => '<#' + item.channel_id + '> · opener <@' + item.opener_id + '>');
      return interaction.reply({ ephemeral: true, content: lines.length ? lines.join('\n') : 'There are no open tickets.' });
    }
  } catch (error) {
    if (interaction.deferred || interaction.replied) return interaction.editReply(error?.userFacing ? error.message : 'Ticket action failed. Check KIRTI channel permissions and ticket configuration.');
    return interaction.reply({ content: error?.userFacing ? error.message : 'Ticket action failed. Check KIRTI channel permissions and ticket configuration.', ephemeral: true });
  }
}
