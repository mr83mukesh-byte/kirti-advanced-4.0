import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'timeout';
export const description = 'Timeout a member. Usage: +timeout @member <30s|10m|2h|1d> <reason>';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export const botPermissions = [PermissionFlagsBits.ModerateMembers];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
