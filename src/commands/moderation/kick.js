import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { executeModeration } from '../../moderation/commands.js';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.KickMembers];
export const botPermissions = [PermissionFlagsBits.KickMembers];
export const data = new SlashCommandBuilder().setName('kick').setDescription('Kick a server member.').setDefaultMemberPermissions(PermissionFlagsBits.KickMembers).addUserOption((o) => o.setName('member').setDescription('Member to kick').setRequired(true)).addStringOption((o) => o.setName('reason').setDescription('Reason for the kick').setRequired(true).setMinLength(3).setMaxLength(500));
export async function execute(interaction, client) { await executeModeration('kick', interaction, client, { member: interaction.options.getUser('member'), reason: interaction.options.getString('reason') }); }
