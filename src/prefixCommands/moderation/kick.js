import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'kick';
export const description = 'Kick a server member. Usage: +kick @member <reason>';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.KickMembers];
export const botPermissions = [PermissionFlagsBits.KickMembers];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
