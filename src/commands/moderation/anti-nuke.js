import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { antiNukeStore } from '../../database/antiNuke.js';
import { createTextPages, sendPaginatedInteraction } from '../../utils/pagination.js';

export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageGuild];

export const data = new SlashCommandBuilder()
  .setName('anti-nuke')
  .setDescription('Configure KIRTI Anti-Nuke audit-log monitoring.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s.setName('status').setDescription('Show Anti-Nuke configuration.'))
  .addSubcommand((s) => s.setName('enable').setDescription('Enable Anti-Nuke monitoring.'))
  .addSubcommand((s) => s.setName('disable').setDescription('Disable Anti-Nuke monitoring.'))
  .addSubcommand((s) => s.setName('config').setDescription('Set action threshold, time window and timeout.')
    .addIntegerOption((o) => o.setName('threshold').setDescription('Destructive actions before containment (2–10)').setRequired(true).setMinValue(2).setMaxValue(10))
    .addIntegerOption((o) => o.setName('window').setDescription('Detection window in seconds (5–120)').setRequired(true).setMinValue(5).setMaxValue(120))
    .addIntegerOption((o) => o.setName('timeout').setDescription('Executor timeout in minutes; 0 disables timeout').setRequired(true).setMinValue(0).setMaxValue(60)))
  .addSubcommand((s) => s.setName('alert-channel').setDescription('Set or clear the Anti-Nuke alert channel.')
    .addChannelOption((o) => o.setName('channel').setDescription('Alert channel; omit to clear').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((s) => s.setName('trust-add').setDescription('Exempt a trusted moderator or bot.')
    .addUserOption((o) => o.setName('user').setDescription('Trusted user').setRequired(true)))
  .addSubcommand((s) => s.setName('trust-remove').setDescription('Remove a trusted-user exemption.')
    .addUserOption((o) => o.setName('user').setDescription('User to untrust').setRequired(true)))
  .addSubcommand((s) => s.setName('trust-list').setDescription('List trusted users.'));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  const action = interaction.options.getSubcommand();
  try {
    if (action === 'status') {
      const s = antiNukeStore.get(interaction.guild.id);
      return interaction.reply({ ephemeral: true, content:
        '**KIRTI Anti-Nuke:** ' + (s.enabled ? '**ENABLED**' : '**DISABLED**') +
        '\nThreshold: ' + s.threshold + ' actions / ' + s.windowSeconds + ' seconds' +
        '\nContainment timeout: ' + s.timeoutMinutes + ' minutes' +
        '\nAlert channel: ' + (s.alertChannelId ? '<#' + s.alertChannelId + '>' : 'Not set') +
        '\nTrusted users: ' + antiNukeStore.listTrusted(interaction.guild.id).length +
        '\nMonitors bans, kicks, prunes, channel/permission-overwrite/role deletions, and webhook/integration deletions.' });
    }
    if (action === 'enable' && !interaction.appPermissions?.has(PermissionFlagsBits.ViewAuditLog)) return interaction.reply({ content: 'I need View Audit Log permission before Anti-Nuke can be enabled.', ephemeral: true });
    if (action === 'enable' || action === 'disable') {
      const s = antiNukeStore.save(interaction.guild.id, { enabled: action === 'enable' });
      return interaction.reply({ ephemeral: true, content: 'Anti-Nuke is now **' + (s.enabled ? 'ENABLED' : 'DISABLED') + '**.' });
    }
    if (action === 'config') {
      const s = antiNukeStore.save(interaction.guild.id, {
        threshold: interaction.options.getInteger('threshold', true),
        windowSeconds: interaction.options.getInteger('window', true),
        timeoutMinutes: interaction.options.getInteger('timeout', true),
      });
      return interaction.reply({ ephemeral: true, content: 'Saved: ' + s.threshold + ' actions in ' + s.windowSeconds + ' seconds; timeout ' + s.timeoutMinutes + ' minutes.' });
    }
    if (action === 'alert-channel') {
      const channel = interaction.options.getChannel('channel');
      antiNukeStore.save(interaction.guild.id, { alertChannelId: channel?.id ?? null });
      return interaction.reply({ ephemeral: true, content: channel ? 'Anti-Nuke alerts will be sent to ' + channel + '.' : 'Anti-Nuke alert channel cleared.' });
    }
    if (action === 'trust-add') {
      const user = interaction.options.getUser('user', true);
      if (user.id === interaction.guild.ownerId) return interaction.reply({ content: 'The server owner is already trusted.', ephemeral: true });
      antiNukeStore.addTrusted(interaction.guild.id, user.id, interaction.user.id);
      return interaction.reply({ content: 'Added <@' + user.id + '> to the Anti-Nuke trusted list.', ephemeral: true });
    }
    if (action === 'trust-remove') {
      const user = interaction.options.getUser('user', true);
      const removed = antiNukeStore.removeTrusted(interaction.guild.id, user.id);
      return interaction.reply({ content: removed ? 'Removed <@' + user.id + '> from the trusted list.' : 'That user was not on the trusted list.', ephemeral: true });
    }
    if (action === 'trust-list') {
      const ids = antiNukeStore.listTrusted(interaction.guild.id);
      if (!ids.length) return interaction.reply({ content: 'No trusted users configured.', ephemeral: true });
      return sendPaginatedInteraction(interaction, createTextPages('Anti-Nuke trusted users', ids.map((id) => '<@' + id + '> — ' + id), { pageSize: 10 }), { ephemeral: true });
    }
  } catch (error) {
    console.error('[KIRTI] Anti-Nuke command failed:', error);
    const response = { content: error instanceof RangeError || error instanceof TypeError ? error.message : 'Could not update Anti-Nuke settings.', ephemeral: true };
    if (interaction.deferred || interaction.replied) return interaction.followUp(response);
    return interaction.reply(response);
  }
}
