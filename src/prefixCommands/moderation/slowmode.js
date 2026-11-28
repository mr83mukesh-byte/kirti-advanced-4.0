import { PermissionFlagsBits } from 'discord.js';
import { executePrefixModeration } from '../../moderation/commands.js';
export const name = 'slowmode';
export const description = 'Set or disable channel slowmode. Usage: +slowmode <0-21600> [reason]';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageChannels];
export const botPermissions = [PermissionFlagsBits.ManageChannels];
export async function execute(message, args, client) { await executePrefixModeration(name, message, args, client); }
