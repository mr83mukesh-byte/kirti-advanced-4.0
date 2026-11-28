import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export const data = new SlashCommandBuilder().setName('warn').setDescription('Issue a persistent warning to a member.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption((o) => o.setName('member').setDescription('Member to warn').setRequired(true)).addStringOption((o) => o.setName('reason').setDescription('Reason for the warning').setRequired(true).setMinLength(3).setMaxLength(500));
export async function execute(interaction, client) { await executeModeration('warn', interaction, client, { member: interaction.options.getUser('member'), reason: interaction.options.getString('reason') }); }
