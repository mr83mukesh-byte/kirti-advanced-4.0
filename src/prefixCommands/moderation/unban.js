import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'unban';
export const description = 'Unban a Discord user ID. Usage: +unban <user-id> [reason]';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.BanMembers];
export const botPermissions = [PermissionFlagsBits.BanMembers];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
