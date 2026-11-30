import { PermissionFlagsBits } from 'discord.js';
import { warningStore } from '../database/warnings.js';
import { emitLog } from '../logging/service.js';
import { createTextPages, sendPaginatedInteraction, sendPaginatedMessage } from '../utils/pagination.js';

const SNOWFLAKE = /^\d{17,20}$/;
const DURATION = /^(\d{1,5})(s|m|h|d)$/i;
const MAX_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000;
const ACTIONS = {
  ban: { permission: PermissionFlagsBits.BanMembers, botPermission: PermissionFlagsBits.BanMembers, needsMember: true },
  unban: { permission: PermissionFlagsBits.BanMembers, botPermission: PermissionFlagsBits.BanMembers },
  kick: { permission: PermissionFlagsBits.KickMembers, botPermission: PermissionFlagsBits.KickMembers, needsMember: true },
  timeout: { permission: PermissionFlagsBits.ModerateMembers, botPermission: PermissionFlagsBits.ModerateMembers, needsMember: true },
  untimeout: { permission: PermissionFlagsBits.ModerateMembers, botPermission: PermissionFlagsBits.ModerateMembers, needsMember: true },
  warn: { permission: PermissionFlagsBits.ModerateMembers, needsMember: true },
  warnings: { permission: PermissionFlagsBits.ModerateMembers, needsMember: true },
  warnremove: { permission: PermissionFlagsBits.ModerateMembers },
  purge: { permission: PermissionFlagsBits.ManageMessages, botPermission: PermissionFlagsBits.ManageMessages },
  slowmode: { permission: PermissionFlagsBits.ManageChannels, botPermission: PermissionFlagsBits.ManageChannels },
};

function fail(message) { const error = new Error(message); error.userFacing = true; throw error; }
function cleanReason(reason, fallback = '') {
  const value = typeof reason === 'string' ? reason.trim() : '';
  if (!value) return fallback;
  if (value.length > 500) fail('Reasons must be 500 characters or fewer.');
  return value;
}
function parseSnowflake(value) {
  const match = String(value ?? '').match(/^(?:<@!?(\d{17,20})>|(\d{17,20}))$/);
  return match?.[1] ?? match?.[2] ?? null;
}
function parseDuration(value) {
  const match = String(value ?? '').trim().match(DURATION);
  if (!match) fail('Use a duration like `30s`, `10m`, `2h`, or `1d`.');
  const unit = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2].toLowerCase()];
  const milliseconds = Number(match[1]) * unit;
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 1_000 || milliseconds > MAX_TIMEOUT_MS) {
    fail('Timeout duration must be from 1 second to 28 days.');
  }
  return milliseconds;
}
function memberId(input) {
  const id = typeof input === 'string' ? parseSnowflake(input) : input?.id;
  if (!id) fail('Provide a valid server member or Discord user ID.');
  return id;
}
async function fetchMember(guild, id) {
  try { return await guild.members.fetch(id); }
  catch (error) {
    if (error.code === 10007 || error.code === 10013) return null;
    throw error;
  }
}
function ensureTargetAllowed(guild, actor, botMember, target) {
  if (target.id === guild.ownerId) fail('The server owner cannot be moderated.');
  if (target.id === actor.id) fail('You cannot moderate yourself.');
  if (target.id === botMember.id) fail('I cannot moderate myself.');
  if (actor.id !== guild.ownerId && target.roles.highest.comparePositionTo(actor.roles.highest) >= 0) {
    fail('You cannot moderate a member with an equal or higher role.');
  }
  if (target.roles.highest.comparePositionTo(botMember.roles.highest) >= 0) {
    fail('My highest role must be above the target member’s highest role.');
  }
}
async function contextFor(ctx) {
  const isInteraction = Boolean(ctx?.isChatInputCommand?.());
  const guild = isInteraction ? ctx.guild : ctx.guild;
  if (!guild) fail('This command can only be used in a server.');
  let actor = ctx.member;
  if (isInteraction) {
    try { actor = await guild.members.fetch(ctx.user.id); }
    catch { actor = null; }
  }
  const permissions = isInteraction ? ctx.memberPermissions : actor?.permissions;
  const channel = isInteraction ? ctx.channel : ctx.channel;
  const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
  if (!actor || !permissions || !botMember) fail('I could not verify server membership or permissions. Please try again.');
  return { isInteraction, guild, actor, permissions, channel, botMember, user: isInteraction ? ctx.user : ctx.author };
}
async function respond(ctx, message) {
  if (ctx.isInteraction) {
    if (ctx.interaction.deferred || ctx.interaction.replied) await ctx.interaction.editReply({ content: message });
    else await ctx.interaction.reply({ content: message, ephemeral: true });
  } else await ctx.message.reply(message);
}
async function logAction(_client, guild, action, actorId, target, reason) {
  await emitLog(guild, 'moderation_action', {
    title: `Moderation action: ${action}`,
    description: `A moderation action was performed by <@${actorId}>.`,
    fields: [
      { name: 'Moderator ID', value: String(actorId), inline: true },
      { name: 'Target / channel ID', value: target ? String(target) : 'Not applicable', inline: true },
      { name: 'Reason', value: String(reason || 'No reason provided').slice(0, 1024) },
    ],
  });
}
async function ensurePermissions(ctx, action) {
  const rule = ACTIONS[action];
  if (!rule) fail('Unknown moderation command.');
  if (!ctx.permissions.has(rule.permission)) fail('You do not have permission to use this moderation command.');
  if (rule.botPermission) {
    const botPermissions = ctx.channel?.permissionsFor?.(ctx.botMember);
    if (!botPermissions?.has(rule.botPermission)) fail('I do not have the required permission in this channel.');
  }
  return rule;
}

async function perform(action, ctx, client, input) {
  const context = await contextFor(ctx);
  const rule = await ensurePermissions(context, action);
  const { guild, actor, botMember } = context;
  let targetId;
  let target;
  let reason = cleanReason(input.reason);
  if (rule.needsMember) {
    targetId = memberId(input.member);
    target = await fetchMember(guild, targetId);
    if (!target) fail('That user is not a current member of this server.');
    ensureTargetAllowed(guild, actor, botMember, target);
  }

  switch (action) {
    case 'ban': {
      reason = reason || 'No reason provided';
      await guild.members.ban(target, { reason: `${reason} (moderator ${actor.id})`.slice(0, 512) });
      await logAction(client, guild, 'Ban', actor.id, targetId, reason);
      return `Banned <@${targetId}>. Reason: ${reason}`;
    }
    case 'unban': {
      targetId = parseSnowflake(input.userId);
      if (!targetId) fail('Provide a valid 17–20 digit Discord user ID.');
      if (targetId === guild.ownerId) fail('The server owner cannot be moderated.');
      const existing = await guild.bans.fetch(targetId).catch((error) => {
        if (error.code === 10026) return null;
        throw error;
      });
      if (!existing) fail('That user is not banned from this server.');
      reason = reason || 'No reason provided';
      await guild.members.unban(targetId, `${reason} (moderator ${actor.id})`.slice(0, 512));
      await logAction(client, guild, 'Unban', actor.id, targetId, reason);
      return `Unbanned <@${targetId}>.`;
    }
    case 'kick':
      if (reason.length < 3) fail('Provide a meaningful reason (at least 3 characters).');
      await target.kick(`${reason} (moderator ${actor.id})`.slice(0, 512));
      await logAction(client, guild, 'Kick', actor.id, targetId, reason);
      return `Kicked <@${targetId}>. Reason: ${reason}`;
    case 'timeout': {
      if (reason.length < 3) fail('Provide a meaningful reason (at least 3 characters).');
      const durationMs = parseDuration(input.duration);
      await target.timeout(durationMs, `${reason} (moderator ${actor.id})`.slice(0, 512));
      await logAction(client, guild, 'Timeout', actor.id, targetId, `${input.duration}: ${reason}`);
      return `Timed out <@${targetId}> for ${input.duration}. Reason: ${reason}`;
    }
    case 'untimeout':
      await target.timeout(null, `${reason || 'Timeout removed'} (moderator ${actor.id})`.slice(0, 512));
      await logAction(client, guild, 'Remove timeout', actor.id, targetId, reason || 'No reason provided');
      return `Removed <@${targetId}>’s timeout.`;
    case 'warn': {
      if (reason.length < 3) fail('Provide a meaningful warning reason (at least 3 characters).');
      const warning = warningStore.add({ guildId: guild.id, memberId: targetId, moderatorId: actor.id, reason });
      await logAction(client, guild, 'Warning', actor.id, targetId, `#${warning.id}: ${reason}`);
      return `Warning #${warning.id} issued to <@${targetId}>. Reason: ${reason}`;
    }
    case 'warnings': {
      const rows = warningStore.list(guild.id, targetId);
      if (!rows.length) return `<@${targetId}> has no recorded warnings.`;
      return rows.map((row) => `#${row.id} • <t:${Math.floor(Date.parse(row.created_at) / 1000)}:d> • moderator <@${row.moderator_id}> • ${row.reason}`);
    }
    case 'warnremove': {
      const warningId = Number(input.warningId);
      if (!Number.isSafeInteger(warningId) || warningId < 1) fail('Warning ID must be a positive whole number.');
      const warning = warningStore.find(guild.id, warningId);
      if (!warning) fail('That warning was not found in this server.');
      if (warning.member_id === guild.ownerId) fail('Warnings belonging to the server owner cannot be moderated.');
      const warnedMember = await fetchMember(guild, warning.member_id);
      if (warnedMember) ensureTargetAllowed(guild, actor, botMember, warnedMember);
      if (!warningStore.remove(guild.id, warningId)) fail('The warning was already removed.');
      await logAction(client, guild, 'Warning removed', actor.id, warning.member_id, `warning #${warningId}`);
      return `Removed warning #${warningId} for <@${warning.member_id}>.`;
    }
    case 'purge': {
      const amount = Number(input.amount);
      if (!Number.isInteger(amount) || amount < 1 || amount > 100) fail('Purge amount must be a whole number from 1 to 100.');
      const deleted = await context.channel.bulkDelete(amount, true);
      await logAction(client, guild, 'Purge', actor.id, null, `${deleted.size} messages deleted in <#${context.channel.id}>`);
      return `Deleted ${deleted.size} eligible recent message(s). Messages older than 14 days are not eligible.`;
    }
    case 'slowmode': {
      const seconds = Number(input.seconds);
      if (!Number.isInteger(seconds) || seconds < 0 || seconds > 21_600) fail('Slowmode must be a whole number from 0 to 21,600 seconds.');
      await context.channel.setRateLimitPerUser(seconds, reason || `Configured by ${actor.id}`);
      await logAction(client, guild, 'Slowmode', actor.id, context.channel.id, `${seconds} seconds${reason ? `: ${reason}` : ''}`);
      return seconds === 0 ? 'Slowmode disabled for this channel.' : `Slowmode set to ${seconds} second(s).`;
    }
    default: fail('Unknown moderation command.');
  }
}

export async function executeModeration(action, interaction, client, input) {
  try {
    await interaction.deferReply({ ephemeral: true });
    const result = await perform(action, interaction, client, input);
    if (Array.isArray(result)) await sendPaginatedInteraction(interaction, createTextPages('Warnings for ' + input.member.username, result, { pageSize: 5 }), { ephemeral: true });
    else await interaction.editReply({ content: result });
  } catch (error) {
    if (!error.userFacing) console.error(`[KIRTI] Moderation action ${action} failed:`, error);
    const message = error.userFacing ? error.message : 'The moderation action failed. Check my permissions, role position, and the target, then try again.';
    if (interaction.deferred || interaction.replied) await interaction.editReply({ content: message }).catch(() => {});
    else await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
  }
}

export async function executePrefixModeration(action, message, args, client) {
  try {
    const input = parsePrefixInput(action, args);
    const result = await perform(action, message, client, input);
    if (Array.isArray(result)) await sendPaginatedMessage(message, createTextPages('Warnings for ' + (message.mentions.users.first()?.username ?? 'member'), result, { pageSize: 5 }));
    else await message.reply(result);
  } catch (error) {
    if (!error.userFacing) console.error(`[KIRTI] Prefix moderation action ${action} failed:`, error);
    await message.reply(error.userFacing ? error.message : 'The moderation action failed. Check my permissions, role position, and the target, then try again.').catch(() => {});
  }
}

function parsePrefixInput(action, args) {
  const [first, second, ...rest] = args;
  const joined = (parts) => parts.join(' ').trim();
  switch (action) {
    case 'ban': return { member: first, reason: joined(args.slice(1)) };
    case 'unban': return { userId: first, reason: joined(args.slice(1)) };
    case 'kick': return { member: first, reason: joined(args.slice(1)) };
    case 'timeout': return { member: first, duration: second, reason: joined(rest) };
    case 'untimeout': return { member: first, reason: joined(args.slice(1)) };
    case 'warn': return { member: first, reason: joined(args.slice(1)) };
    case 'warnings': return { member: first };
    case 'warnremove': return { warningId: first };
    case 'purge': return { amount: first };
    case 'slowmode': return { seconds: first, reason: joined(args.slice(1)) };
    default: return {};
  }
}
