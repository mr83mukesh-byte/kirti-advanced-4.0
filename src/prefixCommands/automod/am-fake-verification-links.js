import { PermissionFlagsBits } from 'discord.js';
import { automodProfileStore } from '../../database/security.js';
import { AUTOMOD_PROFILES } from '../../moderation/automodProfiles.js';
export const name = 'am-fake-verification-links';
export const description = 'Configure the Verification phishing links AutoMod filter.';
export const category = 'AutoMod';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export async function execute(message, args) {
 const [action='status'] = args;
 if (!['on','off','status'].includes(action)) return message.reply('Usage: +am-fake-verification-links on|off|status');
 const p=AUTOMOD_PROFILES['fake-verification-links'];
 if(action==='status') return message.reply(`**${p.label}** is **${automodProfileStore.isEnabled(message.guild.id,p.key)?'ON':'OFF'}**.`);
 const enabled=action==='on'; automodProfileStore.setEnabled(message.guild.id,p.key,enabled);
 return message.reply(`**${p.label}** is now **${enabled?'ON':'OFF'}**.`);
}
