import { PermissionFlagsBits } from 'discord.js';
import { automodProfileStore } from '../../database/security.js';
import { AUTOMOD_PROFILES } from '../../moderation/automodProfiles.js';
export const name = 'am-channel-mention-flood';
export const description = 'Configure the Channel mention floods AutoMod filter.';
export const category = 'AutoMod';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export async function execute(message, args) {
 const [action='status'] = args;
 if (!['on','off','status'].includes(action)) return message.reply('Usage: +am-channel-mention-flood on|off|status');
 const p=AUTOMOD_PROFILES['channel-mention-flood'];
 if(action==='status') return message.reply(`**${p.label}** is **${automodProfileStore.isEnabled(message.guild.id,p.key)?'ON':'OFF'}**.`);
 const enabled=action==='on'; automodProfileStore.setEnabled(message.guild.id,p.key,enabled);
 return message.reply(`**${p.label}** is now **${enabled?'ON':'OFF'}**.`);
}
