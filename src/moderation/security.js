import { PermissionFlagsBits } from 'discord.js';
import { securityStore, automodProfileStore } from '../database/security.js';
import { AUTOMOD_PROFILES, detectAutomodProfile } from './automodProfiles.js';

const messageWindows = new Map();
const joinWindows = new Map();

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, times] of messageWindows) {
    const active = times.filter((time) => now - time <= 7000);
    if (active.length) messageWindows.set(key, active);
    else messageWindows.delete(key);
  }
  for (const [key, times] of joinWindows) {
    const active = times.filter((time) => now - time <= 120_000);
    if (active.length) joinWindows.set(key, active);
    else joinWindows.delete(key);
  }
}, 60_000);
cleanupTimer.unref();
const INVITE_PATTERN = /(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/[\w-]+/i;
const LINK_PATTERN = /https?:\/\/[^\s]+/i;

function trimWindow(map, key, now, maxAge) {
  const values = (map.get(key) ?? []).filter((time) => now - time <= maxAge);
  map.set(key, values);
  return values;
}

async function sendAlert(guild, settings, content) {
  if (!settings.alertChannelId) return;
  try {
    const channel = await guild.channels.fetch(settings.alertChannelId);
    const me = guild.members.me;
    if (channel?.isTextBased() && me && channel.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
      await channel.send({ content, allowedMentions: { parse: [] } });
    }
  } catch (error) {
    if (![10003, 50001, 50013].includes(error?.code)) console.error('[KIRTI] Security alert failed:', error);
  }
}

export async function inspectMessage(message) {
  if (!message?.guild || message.author?.bot || !message.member) return false;
  let settings;
  try { settings = securityStore.get(message.guild.id); }
  catch (error) { console.error('[KIRTI] Security settings unavailable:', error); return false; }

  const content = message.content ?? '';
  let reason = null;
  if (!message.member.permissions?.has(PermissionFlagsBits.ManageMessages) && message.guild.ownerId !== message.author.id) {
    for (const profile of Object.values(AUTOMOD_PROFILES)) {
      if (!automodProfileStore.isEnabled(message.guild.id, profile.key)) continue;
      if (detectAutomodProfile(profile.key, message)) { reason = 'AutoMod filter: ' + profile.label + '.'; break; }
    }
  }
  if (settings.antiInvites && INVITE_PATTERN.test(content)) reason = 'Discord invite links are disabled.';
  else if (settings.antiLinks && LINK_PATTERN.test(content)) reason = 'Links are disabled.';
  if (!reason && settings.antiSpam) {
    const now = Date.now();
    const key = message.guild.id + ':' + message.author.id;
    const recent = trimWindow(messageWindows, key, now, 7000);
    recent.push(now);
    if (recent.length >= 6) {
      reason = 'Message rate exceeded the anti-spam threshold.';
      messageWindows.set(key, []);
    }
  }
  if (!reason) return false;

  try {
    if (message.deletable) await message.delete();
    await sendAlert(message.guild, settings, 'Security filter removed a message from user ID ' + message.author.id + '. Reason: ' + reason);
  } catch (error) {
    if (![10008, 50001, 50013].includes(error?.code)) console.error('[KIRTI] Security message action failed:', error);
  }
  return true;
}

export async function inspectMemberJoin(member) {
  if (!member?.guild) return;
  let settings;
  try { settings = securityStore.get(member.guild.id); }
  catch (error) { console.error('[KIRTI] Security settings unavailable:', error); return; }

  const now = Date.now();
  const joins = trimWindow(joinWindows, member.guild.id, now, settings.raidWindowSeconds * 1000);
  joins.push(now);
  if (joins.length >= settings.raidJoinThreshold) {
    await sendAlert(member.guild, settings, 'Possible raid: ' + joins.length + ' members joined within ' + settings.raidWindowSeconds + ' seconds. Review new members and server verification settings.');
    joinWindows.set(member.guild.id, []);
  }
  if (settings.minAccountAgeDays > 0) {
    const ageDays = (now - member.user.createdTimestamp) / 86400000;
    if (ageDays < settings.minAccountAgeDays) {
      await sendAlert(member.guild, settings, 'A new member has an account younger than the configured ' + settings.minAccountAgeDays + '-day threshold. Member ID: ' + member.id + '. Manual review recommended.');
    }
  }
}
