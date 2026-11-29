import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'untimeout';
export const description = 'Remove a member timeout. Usage: +untimeout @member [reason]';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ModerateMembers];
export const botPermissions = [PermissionFlagsBits.ModerateMembers];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
