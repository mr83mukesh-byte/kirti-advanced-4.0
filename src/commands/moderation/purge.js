import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageMessages];
export const botPermissions = [PermissionFlagsBits.ManageMessages];
export const data = new SlashCommandBuilder().setName('purge').setDescription('Bulk-delete 1–100 eligible recent messages.').setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages).addIntegerOption((o) => o.setName('amount').setDescription('Number of recent messages to delete').setRequired(true).setMinValue(1).setMaxValue(100));
export async function execute(interaction, client) { await executeModeration('purge', interaction, client, { amount: interaction.options.getInteger('amount') }); }
