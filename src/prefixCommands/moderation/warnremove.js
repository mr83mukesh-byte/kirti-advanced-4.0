import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'warnremove';
export const description = 'Remove a warning by ID. Usage: +warnremove <warning-id>';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
