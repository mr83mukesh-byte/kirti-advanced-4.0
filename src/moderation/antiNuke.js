import { AuditLogEvent, PermissionFlagsBits } from 'discord.js';
import { antiNukeStore } from '../database/antiNuke.js';

const windows = new Map();
const ACTION_LABELS = new Map([
  [AuditLogEvent.MemberBanAdd, 'member bans'],
  [AuditLogEvent.MemberKick, 'member kicks'],
  [AuditLogEvent.MemberPrune, 'member prunes'],
  [AuditLogEvent.ChannelCreate, 'channel creations'],
  [AuditLogEvent.ChannelUpdate, 'channel updates'],
  [AuditLogEvent.ChannelDelete, 'channel deletions'],
  [AuditLogEvent.ChannelOverwriteCreate, 'permission overwrite creations'],
  [AuditLogEvent.ChannelOverwriteUpdate, 'permission overwrite updates'],
  [AuditLogEvent.ChannelOverwriteDelete, 'permission overwrite deletions'],
  [AuditLogEvent.RoleCreate, 'role creations'],
  [AuditLogEvent.RoleUpdate, 'role updates'],
  [AuditLogEvent.RoleDelete, 'role deletions'],
  [AuditLogEvent.MemberRoleUpdate, 'member role changes'],
  [AuditLogEvent.EmojiCreate, 'emoji creations'],
  [AuditLogEvent.EmojiUpdate, 'emoji updates'],
  [AuditLogEvent.EmojiDelete, 'emoji deletions'],
  [AuditLogEvent.StickerCreate, 'sticker creations'],
  [AuditLogEvent.StickerUpdate, 'sticker updates'],
  [AuditLogEvent.StickerDelete, 'sticker deletions'],
  [AuditLogEvent.IntegrationDelete, 'integration deletions'],
  [AuditLogEvent.GuildUpdate, 'server setting changes'],
  [AuditLogEvent.WebhookCreate, 'webhook creations'],
  [AuditLogEvent.WebhookUpdate, 'webhook updates'],
  [AuditLogEvent.WebhookDelete, 'webhook deletions'],
  [AuditLogEvent.BotAdd, 'bot additions'],
]);

const cleanup = setInterval(() => {
  const cutoff = Date.now() - 120_000;
  for (const [key, events] of windows) {
    const recent = events.filter((event) => event.at >= cutoff);
    if (recent.length) windows.set(key, recent);
    else windows.delete(key);
  }
}, 60_000);
cleanup.unref();

async function alert(guild, settings, text) {
  if (!settings.alertChannelId) return;
  try {
    const channel = await guild.channels.fetch(settings.alertChannelId);
    const me = guild.members.me;
    if (channel?.isTextBased() && me
      && channel.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
      await channel.send({ content: text, allowedMentions: { parse: [] } });
    }
  } catch (error) {
    if (![10003, 50001, 50013].includes(error?.code)) console.error('[KIRTI] Anti-Nuke alert failed:', error);
  }
}

export async function inspectAuditEntry(guild, entry) {
  if (!guild || !entry?.executorId || !ACTION_LABELS.has(entry.action)) return;
  let settings;
  try { settings = antiNukeStore.get(guild.id); }
  catch (error) { console.error('[KIRTI] Anti-Nuke settings unavailable:', error); return; }
  if (!settings.enabled) return;
  if (entry.executorId === guild.ownerId || antiNukeStore.isTrusted(guild.id, entry.executorId)) return;

  const key = guild.id + ':' + entry.executorId;
  const now = Date.now();
  const recent = (windows.get(key) ?? []).filter((item) => now - item.at <= settings.windowSeconds * 1000);
  recent.push({ at: now, action: entry.action });
  windows.set(key, recent);
  if (recent.length < settings.threshold) return;

  // Clear before awaiting so concurrent audit events cannot repeatedly punish the same burst.
  windows.set(key, []);
  const label = ACTION_LABELS.get(entry.action);
  let actionTaken = 'Staff review required; no destructive rollback was attempted.';
  if (settings.timeoutMinutes > 0) {
    try {
      const executor = await guild.members.fetch(entry.executorId);
      const me = guild.members.me;
      const canTimeout = me?.permissions.has(PermissionFlagsBits.ModerateMembers)
        && executor && executor.id !== guild.ownerId && executor.id !== me.id
        && !executor.permissions.has(PermissionFlagsBits.Administrator)
        && me.roles.highest.comparePositionTo(executor.roles.highest) > 0
        && executor.moderatable;
      if (canTimeout) {
        await executor.timeout(settings.timeoutMinutes * 60_000, 'KIRTI Anti-Nuke: destructive audit-log action threshold exceeded');
        actionTaken = 'Executor was temporarily timed out for ' + settings.timeoutMinutes + ' minutes.';
      } else actionTaken = 'Could not safely timeout executor (permissions or role hierarchy). Staff review required.';
    } catch (error) {
      actionTaken = 'Automatic timeout failed; staff review required.';
      console.error('[KIRTI] Anti-Nuke containment failed:', error);
    }
  }
  await alert(guild, settings,
    '🚨 **KIRTI Anti-Nuke alert**\nExecutor: <@' + entry.executorId + '> (' + entry.executorId + ')\nDetected: ' + recent.length + ' destructive actions within ' + settings.windowSeconds + ' seconds. Latest: ' + label + '.\n' + actionTaken);
}
