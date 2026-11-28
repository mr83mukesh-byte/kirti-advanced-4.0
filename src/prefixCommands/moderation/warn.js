import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'warn';
export const description = 'Issue a persistent warning. Usage: +warn @member <reason>';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
