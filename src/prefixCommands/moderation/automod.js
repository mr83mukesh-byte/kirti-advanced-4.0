import { PermissionFlagsBits } from 'discord.js';
import { executePrefixAutoMod } from '../../moderation/automod.js';

export const name = 'automod';
export const description = 'Manage Discord native AutoMod. Usage: +automod [status|setup|rules|add|remove|enable|disable]';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export const botPermissions = [PermissionFlagsBits.ManageGuild];

export async function execute(message, args) {
  await executePrefixAutoMod(message, args);
}
