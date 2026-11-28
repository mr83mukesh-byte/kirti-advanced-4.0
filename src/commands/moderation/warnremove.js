import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export const data = new SlashCommandBuilder().setName('warnremove').setDescription('Remove a warning by its ID.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addIntegerOption((o) => o.setName('warning_id').setDescription('Warning ID shown by /warnings').setRequired(true).setMinValue(1));
export async function execute(interaction, client) { await executeModeration('warnremove', interaction, client, { warningId: interaction.options.getInteger('warning_id') }); }
