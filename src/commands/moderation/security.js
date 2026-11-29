import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { securityStore } from '../../database/security.js';

export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export const botPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];

export const data = new SlashCommandBuilder()
  .setName('security')
  .setDescription('Configure KIRTI security and anti-abuse protections.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s.setName('status').setDescription('Show security configuration.'))
  .addSubcommand((s) => s.setName('toggle').setDescription('Enable or disable a security filter.')
    .addStringOption((o) => o.setName('filter').setDescription('Filter to change').setRequired(true)
      .addChoices({ name: 'Anti-spam', value: 'antiSpam' }, { name: 'Anti-links', value: 'antiLinks' }, { name: 'Anti-invites', value: 'antiInvites' }))
    .addBooleanOption((o) => o.setName('enabled').setDescription('Enable this filter').setRequired(true)))
  .addSubcommand((s) => s.setName('account-age').setDescription('Set the minimum account age alert threshold.')
    .addIntegerOption((o) => o.setName('days').setDescription('0 disables account-age alerts').setRequired(true).setMinValue(0).setMaxValue(365)))
  .addSubcommand((s) => s.setName('raid-threshold').setDescription('Configure join-burst detection.')
    .addIntegerOption((o) => o.setName('joins').setDescription('Join count threshold').setRequired(true).setMinValue(3).setMaxValue(50))
    .addIntegerOption((o) => o.setName('seconds').setDescription('Time window in seconds').setRequired(true).setMinValue(5).setMaxValue(120)))
  .addSubcommand((s) => s.setName('quarantine-role').setDescription('Choose the role KIRTI assigns during a detected raid.')
    .addRoleOption((o) => o.setName('role').setDescription('A restricted quarantine role').setRequired(true)))
  .addSubcommand((s) => s.setName('raid-quarantine').setDescription('Enable or disable automatic quarantine after raid detection.')
    .addBooleanOption((o) => o.setName('enabled').setDescription('Automatically assign the configured quarantine role').setRequired(true)))
  .addSubcommand((s) => s.setName('alert-channel').setDescription('Set or clear the security alert channel.')
    .addChannelOption((o) => o.setName('channel').setDescription('Text channel; omit to clear').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  const action = interaction.options.getSubcommand();
  try {
    if (action === 'status') {
      const s = securityStore.get(interaction.guild.id);
      return interaction.reply({ ephemeral: true, content: [
        '**KIRTI Security**',
        'Anti-spam: **' + (s.antiSpam ? 'ON' : 'OFF') + '**',
        'Anti-links: **' + (s.antiLinks ? 'ON' : 'OFF') + '**',
        'Anti-invites: **' + (s.antiInvites ? 'ON' : 'OFF') + '**',
        'Account-age alert: **' + s.minAccountAgeDays + ' days**',
        'Raid detection: **' + s.raidJoinThreshold + ' joins / ' + s.raidWindowSeconds + 's**',
        'Automatic raid quarantine: **' + (s.raidAutoQuarantine ? 'ON' : 'OFF') + '**',
        'Quarantine role: **' + (s.quarantineRoleId ? '<@&' + s.quarantineRoleId + '>' : 'Not set') + '**',
        'Alert channel: **' + (s.alertChannelId ? '<#' + s.alertChannelId + '>' : 'Not set') + '**',
        'Automatic quarantine is opt-in and assigns the configured role to eligible joiners during a detected raid. It does not ban or kick members.',
      ].join('\n') });
    }
    if (action === 'toggle') {
      const key = interaction.options.getString('filter', true);
      const enabled = interaction.options.getBoolean('enabled', true);
      const settings = securityStore.save(interaction.guild.id, { [key]: enabled });
      return interaction.reply({ ephemeral: true, content: key + ' is now **' + (settings[key] ? 'ON' : 'OFF') + '**.' });
    }
    if (action === 'account-age') {
      const days = interaction.options.getInteger('days', true);
      securityStore.save(interaction.guild.id, { minAccountAgeDays: days });
      return interaction.reply({ ephemeral: true, content: days ? 'Accounts younger than ' + days + ' days will be flagged for staff review.' : 'Account-age alerts disabled.' });
    }
    if (action === 'raid-threshold') {
      const raidJoinThreshold = interaction.options.getInteger('joins', true);
      const raidWindowSeconds = interaction.options.getInteger('seconds', true);
      securityStore.save(interaction.guild.id, { raidJoinThreshold, raidWindowSeconds });
      return interaction.reply({ ephemeral: true, content: 'Raid alerts set to ' + raidJoinThreshold + ' joins within ' + raidWindowSeconds + ' seconds.' });
    }
    if (action === 'quarantine-role') {
      const role = interaction.options.getRole('role', true);
      const botMember = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
      if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return interaction.reply({ ephemeral: true, content: 'I need Manage Roles permission before a quarantine role can be configured.' });
      }
      if (role.id === interaction.guild.id || role.managed || role.permissions.has(PermissionFlagsBits.Administrator)
        || role.position >= botMember.roles.highest.position) {
        return interaction.reply({ ephemeral: true, content: 'Choose a non-managed role without Administrator permission, positioned below KIRTI’s highest role.' });
      }
      const settings = securityStore.save(interaction.guild.id, { quarantineRoleId: role.id });
      return interaction.reply({ ephemeral: true, content: 'Quarantine role set to ' + role + '. Configure this role to deny access in channels you want quarantined members blocked from. Automatic quarantine remains ' + (settings.raidAutoQuarantine ? 'ON' : 'OFF') + '.' });
    }
    if (action === 'raid-quarantine') {
      const enabled = interaction.options.getBoolean('enabled', true);
      const current = securityStore.get(interaction.guild.id);
      if (enabled && !current.quarantineRoleId) {
        return interaction.reply({ ephemeral: true, content: 'Set a quarantine role first with /security quarantine-role.' });
      }
      if (enabled) {
        const role = await interaction.guild.roles.fetch(current.quarantineRoleId).catch(() => null);
        const botMember = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
        if (!role || !botMember?.permissions.has(PermissionFlagsBits.ManageRoles)
          || role.managed || role.permissions.has(PermissionFlagsBits.Administrator)
          || role.position >= botMember.roles.highest.position) {
          return interaction.reply({ ephemeral: true, content: 'The configured quarantine role is missing or cannot be managed safely. Reconfigure it and check KIRTI’s role hierarchy.' });
        }
      }
      securityStore.save(interaction.guild.id, { raidAutoQuarantine: enabled });
      return interaction.reply({ ephemeral: true, content: 'Automatic raid quarantine is now **' + (enabled ? 'ON' : 'OFF') + '**. It only activates after the configured join threshold is reached.' });
    }
    if (action === 'alert-channel') {
      const channel = interaction.options.getChannel('channel');
      securityStore.save(interaction.guild.id, { alertChannelId: channel?.id ?? null });
      return interaction.reply({ ephemeral: true, content: channel ? 'Security alerts will be sent to ' + channel + '.' : 'Security alert channel cleared.' });
    }
  } catch (error) {
    console.error('[KIRTI] Security settings failed:', error);
    return interaction.reply({ ephemeral: true, content: error instanceof RangeError || error instanceof TypeError ? error.message : 'Could not save security settings.' });
  }
}
