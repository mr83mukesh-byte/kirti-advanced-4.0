import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.BanMembers];
export const botPermissions = [PermissionFlagsBits.BanMembers];
export const data = new SlashCommandBuilder().setName('ban').setDescription('Ban a server member.').setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addUserOption((o) => o.setName('member').setDescription('Member to ban').setRequired(true)).addStringOption((o) => o.setName('reason').setDescription('Reason for the ban').setMaxLength(500));
export async function execute(interaction, client) { await executeModeration('ban', interaction, client, { member: interaction.options.getUser('member'), reason: interaction.options.getString('reason') }); }
