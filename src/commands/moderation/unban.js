import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.BanMembers];
export const botPermissions = [PermissionFlagsBits.BanMembers];
export const data = new SlashCommandBuilder().setName('unban').setDescription('Unban a user by Discord ID.').setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addStringOption((o) => o.setName('user_id').setDescription('17–20 digit Discord user ID').setRequired(true).setMinLength(17).setMaxLength(20)).addStringOption((o) => o.setName('reason').setDescription('Reason for the unban').setMaxLength(500));
export async function execute(interaction, client) { await executeModeration('unban', interaction, client, { userId: interaction.options.getString('user_id'), reason: interaction.options.getString('reason') }); }
