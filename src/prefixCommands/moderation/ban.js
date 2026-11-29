import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'ban';
export const description = 'Ban a server member. Usage: +ban @member [reason]';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.BanMembers];
export const botPermissions = [PermissionFlagsBits.BanMembers];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
