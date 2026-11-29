import { emitLog } from '../logging/service.js';

export const name = 'guildUpdate';

export async function execute(client, oldGuild, newGuild) {
  const changed = [];
  if (oldGuild.name !== newGuild.name) changed.push('server name');
  if (oldGuild.icon !== newGuild.icon) changed.push('server icon');
  if (oldGuild.verificationLevel !== newGuild.verificationLevel) changed.push('verification level');
  if (oldGuild.afkChannelId !== newGuild.afkChannelId) changed.push('AFK channel');
  if (oldGuild.systemChannelId !== newGuild.systemChannelId) changed.push('system channel');
  if (oldGuild.rulesChannelId !== newGuild.rulesChannelId) changed.push('rules channel');
  if (oldGuild.publicUpdatesChannelId !== newGuild.publicUpdatesChannelId) changed.push('public updates channel');
  if (oldGuild.defaultMessageNotifications !== newGuild.defaultMessageNotifications) changed.push('default notifications');
  if (oldGuild.explicitContentFilter !== newGuild.explicitContentFilter) changed.push('explicit content filter');
  if (oldGuild.mfaLevel !== newGuild.mfaLevel) changed.push('moderator MFA requirement');
  if (oldGuild.preferredLocale !== newGuild.preferredLocale) changed.push('preferred locale');
  if (oldGuild.description !== newGuild.description) changed.push('server description');
  if (oldGuild.premiumProgressBarEnabled !== newGuild.premiumProgressBarEnabled) changed.push('server boost progress bar');
  if (!changed.length) return;

  await emitLog(newGuild, 'guild_update', {
    title: 'Server settings updated',
    description: `Changed settings: ${changed.join(', ')}. Values and description text are intentionally omitted.`,
  });
}
