import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'purge';
export const description = 'Delete up to 100 eligible recent messages. Usage: +purge <1-100>';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageMessages];
export const botPermissions = [PermissionFlagsBits.ManageMessages];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
