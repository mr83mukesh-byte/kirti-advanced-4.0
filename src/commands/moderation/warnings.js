import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export const data = new SlashCommandBuilder().setName('warnings').setDescription('View a member’s warning history.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption((o) => o.setName('member').setDescription('Member whose warnings to view').setRequired(true));
export async function execute(interaction, client) { await executeModeration('warnings', interaction, client, { member: interaction.options.getUser('member') }); }
