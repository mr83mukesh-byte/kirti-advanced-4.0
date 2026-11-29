import { randomUUID } from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } from 'discord.js';
import { serverFeatureStore } from '../database/serverFeatures.js';

const SELF_ASSIGN_BLOCKED_PERMISSIONS = [
  PermissionFlagsBits.Administrator,
  PermissionFlagsBits.ManageGuild,
  PermissionFlagsBits.ManageNicknames,
  PermissionFlagsBits.ManageEmojisAndStickers,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageWebhooks,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.KickMembers,
  PermissionFlagsBits.ModerateMembers,
  PermissionFlagsBits.MuteMembers,
  PermissionFlagsBits.DeafenMembers,
  PermissionFlagsBits.MoveMembers,
  PermissionFlagsBits.ManageEvents,
  PermissionFlagsBits.ManageThreads,
  PermissionFlagsBits.MentionEveryone,
  PermissionFlagsBits.ViewAuditLog,
];

export function canSelfAssign(role, botMember) {
  return Boolean(role && botMember?.permissions.has(PermissionFlagsBits.ManageRoles)
    && !role.managed && role.id !== role.guild.id
    && role.position < botMember.roles.highest.position
    && !SELF_ASSIGN_BLOCKED_PERMISSIONS.some((permission) => role.permissions.has(permission)));
}

export async function assignAutorole(member) {
  const settings = serverFeatureStore.getSettings(member.guild.id);
  if (!settings.autoroleId) return false;
  const role = await member.guild.roles.fetch(settings.autoroleId).catch(() => null);
  const botMember = member.guild.members.me;
  if (!canSelfAssign(role, botMember)) {
    console.warn('[KIRTI] Autorole skipped because the role is missing or outside the bot role hierarchy.');
    return false;
  }
  await member.roles.add(role, 'KIRTI configured autorole');
  return true;
}

export async function createReactionRolePanel(channel, role, label) {
  const guild = channel.guild;
  const botMember = guild.members.me;
  if (!canSelfAssign(role, botMember)) {
    throw new Error('This role cannot be self-assigned. Choose a non-managed role without server-management permissions that is below KIRTI’s highest role.');
  }
  const customId = 'kirti:role:' + randomUUID().replaceAll('-', '').slice(0, 24);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(ButtonStyle.Secondary),
  );
  const message = await channel.send({ content: 'Press the button to add or remove the **' + role.name + '** role.', components: [row] });
  serverFeatureStore.saveReactionRole({ customId, guildId: guild.id, channelId: channel.id, messageId: message.id, roleId: role.id, label });
  return message;
}

export async function handleReactionRoleButton(interaction) {
  const mapping = serverFeatureStore.getReactionRole(interaction.customId);
  if (!mapping || mapping.guild_id !== interaction.guildId || mapping.message_id !== interaction.message.id || mapping.channel_id !== interaction.channelId) {
    await interaction.reply({ content: 'This role button is no longer configured.', ephemeral: true });
    return;
  }
  const role = await interaction.guild.roles.fetch(mapping.role_id).catch(() => null);
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const botMember = interaction.guild.members.me;
  if (!member || !canSelfAssign(role, botMember)) {
    await interaction.reply({ content: 'KIRTI cannot manage this role. Ask a server administrator to check role permissions and hierarchy.', ephemeral: true });
    return;
  }
  if (member.roles.cache.has(role.id)) {
    await member.roles.remove(role, 'Self-service reaction role toggle');
    await interaction.reply({ content: 'Removed the ' + role.name + ' role.', ephemeral: true });
  } else {
    await member.roles.add(role, 'Self-service reaction role toggle');
    await interaction.reply({ content: 'Added the ' + role.name + ' role.', ephemeral: true });
  }
}
