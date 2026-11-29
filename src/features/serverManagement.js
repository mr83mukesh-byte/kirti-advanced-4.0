import { ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } from 'discord.js';
import { serverFeatureStore } from '../database/serverFeatures.js';

export async function assignAutorole(member) {
  const settings = serverFeatureStore.getSettings(member.guild.id);
  if (!settings.autoroleId) return false;
  const role = await member.guild.roles.fetch(settings.autoroleId).catch(() => null);
  const botMember = member.guild.members.me;
  if (!role || role.managed || !botMember?.permissions.has(PermissionFlagsBits.ManageRoles) || role.position >= botMember.roles.highest.position) {
    console.warn('[KIRTI] Autorole skipped because the role is missing or outside the bot role hierarchy.');
    return false;
  }
  await member.roles.add(role, 'KIRTI configured autorole');
  return true;
}

export async function createReactionRolePanel(channel, role, label) {
  const guild = channel.guild;
  const botMember = guild.members.me;
  if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles) || role.managed || role.position >= botMember.roles.highest.position) {
    throw new Error('KIRTI needs Manage Roles and a role higher than the selected role.');
  }
  const customId = 'kirti:role:' + role.id;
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
  if (!role || !member || role.managed || !botMember?.permissions.has(PermissionFlagsBits.ManageRoles) || role.position >= botMember.roles.highest.position) {
    await interaction.reply({ content: 'KIRTI cannot manage this role. Ask a server administrator to check role permissions and hierarchy.', ephemeral: true });
    return;
  }
  if (member.roles.cache.has(role.id)) {
    await member.roles.remove(role, 'Self-service reaction role toggle');
    await interaction.reply({ content: 'Removed the ' + role.name + ' role.', ephemeral: true });
  } else {
    if (role.position >= member.roles.highest.position && !member.permissions.has(PermissionFlagsBits.Administrator)) {
      await interaction.reply({ content: 'Your highest role must be above this role to self-assign it.', ephemeral: true });
      return;
    }
    await member.roles.add(role, 'Self-service reaction role toggle');
    await interaction.reply({ content: 'Added the ' + role.name + ' role.', ephemeral: true });
  }
}
