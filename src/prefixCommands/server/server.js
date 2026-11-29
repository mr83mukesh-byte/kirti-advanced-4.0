import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { serverFeatureStore } from '../../database/serverFeatures.js';
import { canSelfAssign, createReactionRolePanel } from '../../features/serverManagement.js';
import { assertRoleIsManageable } from '../../roles/management.js';

export const name = 'server';
export const description = 'Configure server prefix, autorole, custom commands and announcements.';
export const category = 'Server';

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'config', ...values] = args;
  const has = (permission) => message.member.permissions.has(permission);
  try {
    if (action === 'config') {
      const s = serverFeatureStore.getSettings(message.guild.id);
      return message.reply('Prefix: **' + s.prefix + '** · Autorole: ' + (s.autoroleId ? '<@&' + s.autoroleId + '>' : 'Off') + ' · Custom commands: ' + serverFeatureStore.listCustom(message.guild.id).length);
    }
    if (action === 'prefix') {
      if (!has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const settings = serverFeatureStore.saveSettings(message.guild.id, { prefix: values[0] });
      return message.reply('Prefix changed to **' + settings.prefix + '**.');
    }
    if (action === 'autorole') {
      if (!has(PermissionFlagsBits.ManageRoles)) return message.reply('Manage Roles permission is required.');
      const roleId = values[0]?.match(/^<@&(\d{17,20})>$/)?.[1] ?? values[0] ?? null;
      const role = roleId ? await message.guild.roles.fetch(roleId).catch(() => null) : null;
      const bot = message.guild.members.me;
      if (roleId && !role) return message.reply('Choose a valid server role.');
      if (role) {
        assertRoleIsManageable({ guild: message.guild, actor: message.member, botMember: bot, role, requireRolePermissions: true });
        if (!canSelfAssign(role, bot)) return message.reply('Autorole cannot grant elevated management or moderation permissions.');
      }
      serverFeatureStore.saveSettings(message.guild.id, { autoroleId: role?.id ?? null });
      return message.reply(role ? 'Autorole set to ' + role + '.' : 'Autorole disabled.');
    }
    if (action === 'custom-add') {
      if (!has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const name = values.shift()?.toLowerCase();
      const response = values.join(' ');
      serverFeatureStore.saveCustom(message.guild.id, name, response);
      return message.reply('Custom command saved. Invoke it using the configured prefix.');
    }
    if (action === 'custom-remove') {
      if (!has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const removed = serverFeatureStore.removeCustom(message.guild.id, values[0]?.toLowerCase());
      return message.reply(removed ? 'Custom command deleted.' : 'That custom command does not exist.');
    }
    if (action === 'custom-list') {
      const items = serverFeatureStore.listCustom(message.guild.id);
      return message.reply(items.length ? items.map((item) => item.name).join(', ') : 'No custom commands configured.');
    }
    if (action === 'reaction-role') {
      if (!has(PermissionFlagsBits.ManageRoles)) return message.reply('Manage Roles permission is required.');
      const roleId = values[0]?.match(/^<@&(\d{17,20})>$/)?.[1] ?? values[0];
      const role = await message.guild.roles.fetch(roleId).catch(() => null);
      const label = values.slice(1).join(' ').slice(0, 80) || role?.name;
      if (!role) return message.reply('Usage: +server reaction-role <role-id> <button-label>');
      const bot = message.guild.members.me;
      if (!bot?.permissions.has(PermissionFlagsBits.ManageRoles) || role.managed || role.position >= bot.roles.highest.position) return message.reply('KIRTI cannot manage that role.');
      const panel = await createReactionRolePanel(message.channel, role, label);
      return message.reply('Role panel posted: ' + panel.url);
    }
    if (action === 'schedule') {
      if (!has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const rawChannel = values.shift();
      const channelId = rawChannel?.match(/^<#(\d{17,20})>$/)?.[1] ?? rawChannel;
      const sendAt = values.shift();
      const content = values.join(' ');
      const channel = await message.guild.channels.fetch(channelId).catch(() => null);
      if (!channel?.isTextBased() || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) return message.reply('Provide a text channel mention or ID.');
      const id = serverFeatureStore.scheduleAnnouncement({ guildId: message.guild.id, channelId, content, sendAt });
      return message.reply('Announcement #' + id + ' scheduled.');
    }
    return message.reply('Usage: +server config|prefix|autorole|custom-add|custom-remove|custom-list|reaction-role|schedule');
  } catch (error) {
    return message.reply(error.message || 'Server management action failed.');
  }
}
