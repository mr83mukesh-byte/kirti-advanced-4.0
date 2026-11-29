import { PermissionFlagsBits } from 'discord.js';
import { automodProfileStore } from '../../database/security.js';
import { AUTOMOD_PROFILES } from '../../moderation/automodProfiles.js';
export const name = 'am-fake-game-currency';
export const description = 'Configure the Fake free game currency offers AutoMod filter.';
export const category = 'AutoMod';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export async function execute(message, args) {
 const [action='status'] = args;
 if (!['on','off','status'].includes(action)) return message.reply('Usage: +am-fake-game-currency on|off|status');
 const p=AUTOMOD_PROFILES['fake-game-currency'];
 if(action==='status') return message.reply(`**${p.label}** is **${automodProfileStore.isEnabled(message.guild.id,p.key)?'ON':'OFF'}**.`);
 const enabled=action==='on'; automodProfileStore.setEnabled(message.guild.id,p.key,enabled);
 return message.reply(`**${p.label}** is now **${enabled?'ON':'OFF'}**.`);
}
