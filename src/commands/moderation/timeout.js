import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export const botPermissions = [PermissionFlagsBits.ModerateMembers];
export const data = new SlashCommandBuilder().setName('timeout').setDescription('Timeout a member for a duration.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption((o) => o.setName('member').setDescription('Member to timeout').setRequired(true)).addStringOption((o) => o.setName('duration').setDescription('Duration: 30s, 10m, 2h, or 1d (maximum 28d)').setRequired(true).setMaxLength(8)).addStringOption((o) => o.setName('reason').setDescription('Reason for the timeout').setRequired(true).setMinLength(3).setMaxLength(500));
export async function execute(interaction, client) { await executeModeration('timeout', interaction, client, { member: interaction.options.getUser('member'), duration: interaction.options.getString('duration'), reason: interaction.options.getString('reason') }); }
