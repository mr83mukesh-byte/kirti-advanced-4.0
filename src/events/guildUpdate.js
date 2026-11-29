import { emitLog } from '../logging/service.js';
export const name = 'guildUpdate';
export async function execute(client, oldGuild, newGuild) {
  const changed = [];
  if (oldGuild.name !== newGuild.name) changed.push('server name');
  if (oldGuild.icon !== newGuild.icon) changed.push('server icon');
  if (oldGuild.verificationLevel !== newGuild.verificationLevel) changed.push('verification level');
  if (oldGuild.afkChannelId !== newGuild.afkChannelId) changed.push('AFK channel');
  if (oldGuild.systemChannelId !== newGuild.systemChannelId) changed.push('system channel');
  if (oldGuild.defaultMessageNotifications !== newGuild.defaultMessageNotifications) changed.push('default notifications');
  if (!changed.length) return;
  await emitLog(newGuild, 'guild_update', { title: 'Server settings updated', description: `Changed settings: ${changed.join(', ')}.` });
}
