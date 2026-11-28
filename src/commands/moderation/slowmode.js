import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageChannels];
export const botPermissions = [PermissionFlagsBits.ManageChannels];
export const data = new SlashCommandBuilder().setName('slowmode').setDescription('Set channel slowmode; 0 disables it.').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels).addIntegerOption((o) => o.setName('seconds').setDescription('Delay between messages (0–21600 seconds)').setRequired(true).setMinValue(0).setMaxValue(21600)).addStringOption((o) => o.setName('reason').setDescription('Reason for changing slowmode').setMaxLength(500));
export async function execute(interaction, client) { await executeModeration('slowmode', interaction, client, { seconds: interaction.options.getInteger('seconds'), reason: interaction.options.getString('reason') }); }
