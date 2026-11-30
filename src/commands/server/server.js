import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { serverFeatureStore } from '../../database/serverFeatures.js';
import { canSelfAssign, createReactionRolePanel } from '../../features/serverManagement.js';
import { assertRoleIsManageable } from '../../roles/management.js';
import { createTextPages, sendPaginatedInteraction } from '../../utils/pagination.js';

export const category = 'Server';
export const data = new SlashCommandBuilder()
  .setName('server')
  .setDescription('Manage KIRTI server settings and member tools.')
  .addSubcommand((s) => s.setName('config').setDescription('Show current server configuration.'))
  .addSubcommand((s) => s.setName('prefix').setDescription('Change the server command prefix.')
    .addStringOption((o) => o.setName('value').setDescription('New prefix (1–3 characters)').setRequired(true).setMinLength(1).setMaxLength(3)))
  .addSubcommand((s) => s.setName('autorole').setDescription('Set or clear the role given to new members.')
    .addRoleOption((o) => o.setName('role').setDescription('Role to assign; omit to clear')))
  .addSubcommand((s) => s.setName('custom-add').setDescription('Create or update a custom prefix command.')
    .addStringOption((o) => o.setName('name').setDescription('Command name').setRequired(true).setMaxLength(32))
    .addStringOption((o) => o.setName('response').setDescription('Response text').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('custom-remove').setDescription('Delete a custom prefix command.')
    .addStringOption((o) => o.setName('name').setDescription('Command name').setRequired(true).setMaxLength(32)))
  .addSubcommand((s) => s.setName('custom-list').setDescription('List custom prefix commands.'))
  .addSubcommand((s) => s.setName('reaction-role').setDescription('Post a button that toggles an approved role.')
    .addRoleOption((o) => o.setName('role').setDescription('Self-assignable role').setRequired(true))
    .addStringOption((o) => o.setName('label').setDescription('Button label').setRequired(true).setMaxLength(80))
    .addChannelOption((o) => o.setName('channel').setDescription('Panel channel').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((s) => s.setName('schedule').setDescription('Schedule a server announcement (ISO date/time).')
    .addChannelOption((o) => o.setName('channel').setDescription('Announcement channel').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .addStringOption((o) => o.setName('send_at').setDescription('Future ISO timestamp, e.g. 2026-12-01T18:00:00+05:30').setRequired(true).setMaxLength(40))
    .addStringOption((o) => o.setName('message').setDescription('Announcement text').setRequired(true).setMaxLength(1900)))
  .addSubcommand((s) => s.setName('nickname').setDescription('Change a member nickname.')
    .addUserOption((o) => o.setName('member').setDescription('Member').setRequired(true))
    .addStringOption((o) => o.setName('value').setDescription('New nickname; use - to clear').setRequired(true).setMaxLength(32)))
  .addSubcommand((s) => s.setName('member-role').setDescription('Add or remove a role from a member.')
    .addUserOption((o) => o.setName('member').setDescription('Member').setRequired(true))
    .addRoleOption((o) => o.setName('role').setDescription('Role').setRequired(true))
    .addStringOption((o) => o.setName('action').setDescription('Role action').setRequired(true)
      .addChoices({ name: 'Add', value: 'add' }, { name: 'Remove', value: 'remove' })));

function requirePermission(interaction, permission, label) {
  if (!interaction.memberPermissions?.has(permission)) throw new Error(label + ' permission is required.');
}
function checkRoleHierarchy(actor, bot, role) {
  if (role.managed || role.id === role.guild.id || role.position >= bot.roles.highest.position) throw new Error('KIRTI must have a role above the selected role, and managed roles cannot be changed.');
  if (!actor.permissions.has(PermissionFlagsBits.Administrator) && role.position >= actor.roles.highest.position) throw new Error('Your highest role must be above the selected role.');
}

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  const action = interaction.options.getSubcommand();
  try {
    if (action === 'config') {
      const s = serverFeatureStore.getSettings(interaction.guild.id);
      return interaction.reply({ ephemeral: true, content: 'Prefix: **' + s.prefix + '**\nAutorole: **' + (s.autoroleId ? '<@&' + s.autoroleId + '>' : 'Off') + '**\nCustom commands: **' + serverFeatureStore.listCustom(interaction.guild.id).length + '**' });
    }
    if (action === 'prefix') {
      requirePermission(interaction, PermissionFlagsBits.ManageGuild, 'Manage Server');
      const prefix = interaction.options.getString('value', true);
      const s = serverFeatureStore.saveSettings(interaction.guild.id, { prefix });
      return interaction.reply({ ephemeral: true, content: 'Server prefix changed to **' + s.prefix + '**.' });
    }
    if (action === 'autorole') {
      requirePermission(interaction, PermissionFlagsBits.ManageRoles, 'Manage Roles');
      const role = interaction.options.getRole('role');
      const bot = interaction.guild.members.me;
      if (role) {
        const actor = await interaction.guild.members.fetch(interaction.user.id);
        assertRoleIsManageable({ guild: interaction.guild, actor, botMember: bot, role, requireRolePermissions: true });
        if (!canSelfAssign(role, bot)) throw new Error('Autorole cannot grant elevated management or moderation permissions.');
      }
      serverFeatureStore.saveSettings(interaction.guild.id, { autoroleId: role?.id ?? null });
      return interaction.reply({ ephemeral: true, content: role ? 'Autorole set to ' + role + '.' : 'Autorole disabled.' });
    }
    if (action === 'custom-add') {
      requirePermission(interaction, PermissionFlagsBits.ManageGuild, 'Manage Server');
      serverFeatureStore.saveCustom(interaction.guild.id, interaction.options.getString('name', true).toLowerCase(), interaction.options.getString('response', true));
      return interaction.reply({ ephemeral: true, content: 'Custom command saved. Use it with the configured prefix.' });
    }
    if (action === 'custom-remove') {
      requirePermission(interaction, PermissionFlagsBits.ManageGuild, 'Manage Server');
      const removed = serverFeatureStore.removeCustom(interaction.guild.id, interaction.options.getString('name', true).toLowerCase());
      return interaction.reply({ ephemeral: true, content: removed ? 'Custom command deleted.' : 'That custom command does not exist.' });
    }
    if (action === 'custom-list') {
      const commands = serverFeatureStore.listCustom(interaction.guild.id);
      if (!commands.length) return interaction.reply({ ephemeral: true, content: 'No custom commands configured.' });
      return sendPaginatedInteraction(interaction, createTextPages('Custom prefix commands', commands.map((item) => item.name), { pageSize: 15 }), { ephemeral: true });
    }
    if (action === 'reaction-role') {
      requirePermission(interaction, PermissionFlagsBits.ManageRoles, 'Manage Roles');
      const role = interaction.options.getRole('role', true);
      const actor = await interaction.guild.members.fetch(interaction.user.id);
      const bot = interaction.guild.members.me;
      checkRoleHierarchy(actor, bot, role);
      const channel = interaction.options.getChannel('channel') ?? interaction.channel;
      const message = await createReactionRolePanel(channel, role, interaction.options.getString('label', true));
      return interaction.reply({ ephemeral: true, content: 'Role panel posted: ' + message.url });
    }
    if (action === 'schedule') {
      requirePermission(interaction, PermissionFlagsBits.ManageGuild, 'Manage Server');
      const channel = interaction.options.getChannel('channel', true);
      const sendAt = interaction.options.getString('send_at', true);
      const message = interaction.options.getString('message', true);
      const id = serverFeatureStore.scheduleAnnouncement({ guildId: interaction.guild.id, channelId: channel.id, content: message, sendAt });
      return interaction.reply({ ephemeral: true, content: 'Announcement #' + id + ' scheduled for ' + new Date(sendAt).toISOString() + '.' });
    }
    if (action === 'nickname') {
      requirePermission(interaction, PermissionFlagsBits.ManageNicknames, 'Manage Nicknames');
      const user = interaction.options.getUser('member', true);
      const target = await interaction.guild.members.fetch(user.id);
      const actor = await interaction.guild.members.fetch(interaction.user.id);
      const bot = interaction.guild.members.me;
      const actorCanManageHigher = actor.id === interaction.guild.ownerId || actor.permissions.has(PermissionFlagsBits.Administrator);
      if (target.id === interaction.guild.ownerId || (!actorCanManageHigher && target.roles.highest.position >= actor.roles.highest.position) || target.roles.highest.position >= bot.roles.highest.position) throw new Error('Role hierarchy prevents changing this member nickname.');
      const value = interaction.options.getString('value', true);
      await target.setNickname(value === '-' ? null : value, 'KIRTI server management command');
      return interaction.reply({ ephemeral: true, content: 'Nickname updated for ' + target.user.tag + '.' });
    }
    if (action === 'member-role') {
      requirePermission(interaction, PermissionFlagsBits.ManageRoles, 'Manage Roles');
      const user = interaction.options.getUser('member', true);
      const target = await interaction.guild.members.fetch(user.id);
      const role = interaction.options.getRole('role', true);
      const actor = await interaction.guild.members.fetch(interaction.user.id);
      const bot = interaction.guild.members.me;
      assertRoleIsManageable({ guild: interaction.guild, actor, botMember: bot, role, requireRolePermissions: true });
      if (target.id === interaction.guild.ownerId || target.roles.highest.position >= bot.roles.highest.position) throw new Error('Role hierarchy prevents changing this member.');
      const add = interaction.options.getString('action', true) === 'add';
      await target.roles[add ? 'add' : 'remove'](role, 'KIRTI server management command');
      return interaction.reply({ ephemeral: true, content: (add ? 'Added ' : 'Removed ') + role + ' ' + (add ? 'to ' : 'from ') + target.user.tag + '.' });
    }
  } catch (error) {
    const response = { ephemeral: true, content: error.message || 'Server management action failed.' };
    if (interaction.deferred || interaction.replied) return interaction.followUp(response);
    return interaction.reply(response);
  }
}
