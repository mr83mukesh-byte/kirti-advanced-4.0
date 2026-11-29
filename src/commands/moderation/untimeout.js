import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export const botPermissions = [PermissionFlagsBits.ModerateMembers];
export const data = new SlashCommandBuilder().setName('untimeout').setDescription('Remove a member’s timeout.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption((o) => o.setName('member').setDescription('Member whose timeout to remove').setRequired(true)).addStringOption((o) => o.setName('reason').setDescription('Reason for removing the timeout').setMaxLength(500));
export async function execute(interaction, client) { await executeModeration('untimeout', interaction, client, { member: interaction.options.getUser('member'), reason: interaction.options.getString('reason') }); }
