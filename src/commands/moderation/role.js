import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { executeRoleAction, resolveActorMember } from '../../roles/management.js';
import { createTextPages, sendPaginatedInteraction } from '../../utils/pagination.js';

export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageRoles];
export const botPermissions = [PermissionFlagsBits.ManageRoles];

export const data = new SlashCommandBuilder()
  .setName('role')
  .setDescription('Manage server roles and member assignments.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addSubcommand((sub) => sub.setName('create').setDescription('Create a role without granting permissions.')
    .addStringOption((option) => option.setName('name').setDescription('Role name').setRequired(true).setMaxLength(100))
    .addStringOption((option) => option.setName('color').setDescription('Optional hex color, such as #5865F2').setMaxLength(7)))
  .addSubcommand((sub) => sub.setName('delete').setDescription('Delete a manageable role.')
    .addRoleOption((option) => option.setName('role').setDescription('Role to delete').setRequired(true)))
  .addSubcommand((sub) => sub.setName('edit').setDescription('Edit a role without changing its permissions.')
    .addRoleOption((option) => option.setName('role').setDescription('Role to edit').setRequired(true))
    .addStringOption((option) => option.setName('name').setDescription('New role name').setMaxLength(100))
    .addStringOption((option) => option.setName('color').setDescription('New hex color, such as #5865F2').setMaxLength(7))
    .addBooleanOption((option) => option.setName('hoist').setDescription('Display separately in the member list'))
    .addBooleanOption((option) => option.setName('mentionable').setDescription('Allow members to mention this role')))
  .addSubcommand((sub) => sub.setName('add').setDescription('Add a role to a member.')
    .addUserOption((option) => option.setName('member').setDescription('Member').setRequired(true))
    .addRoleOption((option) => option.setName('role').setDescription('Role to add').setRequired(true)))
  .addSubcommand((sub) => sub.setName('remove').setDescription('Remove a role from a member.')
    .addUserOption((option) => option.setName('member').setDescription('Member').setRequired(true))
    .addRoleOption((option) => option.setName('role').setDescription('Role to remove').setRequired(true)))
  .addSubcommand((sub) => sub.setName('info').setDescription('Show role details.')
    .addRoleOption((option) => option.setName('role').setDescription('Role to inspect').setRequired(true)))
  .addSubcommand((sub) => sub.setName('list').setDescription('List server roles.'));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
  try {
    const actor = await resolveActorMember(interaction.guild, interaction.user);
    const action = interaction.options.getSubcommand();
    const input = {};
    if (['delete', 'edit', 'add', 'remove', 'info'].includes(action)) input.role = interaction.options.getRole('role', true);
    if (['add', 'remove'].includes(action)) input.member = interaction.options.getUser('member', true);
    if (action === 'create') {
      input.name = interaction.options.getString('name', true);
      input.color = interaction.options.getString('color');
    }
    if (action === 'edit') {
      for (const key of ['name', 'color', 'hoist', 'mentionable']) {
        const value = key === 'hoist' || key === 'mentionable' ? interaction.options.getBoolean(key) : interaction.options.getString(key);
        if (value !== null) input[key] = value;
      }
    }
    const result = await executeRoleAction(action, { guild: interaction.guild, actor, botMember: interaction.guild.members.me }, input);
    if (Array.isArray(result)) return sendPaginatedInteraction(interaction, createTextPages('Server roles', result, { pageSize: 10 }), { ephemeral: true });
    const response = { content: result, ephemeral: true, allowedMentions: { parse: [] } };
    if (interaction.deferred || interaction.replied) return interaction.followUp(response);
    return interaction.reply(response);
  } catch (error) {
    if (!error?.userFacing) console.error('[KIRTI] Slash role command failed:', error);
    const response = { content: error?.userFacing ? error.message : 'Role management failed. Check my permissions, role positions, and try again.', ephemeral: true };
    if (interaction.deferred || interaction.replied) return interaction.followUp(response);
    return interaction.reply(response);
  }
}
