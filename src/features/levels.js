import { randomInt } from 'node:crypto';
import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { levelStore } from '../database/levels.js';
import { canSelfAssign } from './serverManagement.js';

const cooldowns = new Map();

const cooldownCleanupTimer = setInterval(() => {
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const [key, timestamp] of cooldowns) {
    if (timestamp < cutoff) cooldowns.delete(key);
  }
}, 5 * 60 * 1000);
cooldownCleanupTimer.unref();

export function xpForLevel(level) {
  return 5 * level * level + 50 * level + 100;
}

export function levelFromXp(xp) {
  let level = 0;
  let remaining = xp;
  while (level < 500 && remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level += 1;
  }
  return { level, current: remaining, required: xpForLevel(level) };
}

export async function awardMessageXp(message) {
  if (!message?.guild || message.author?.bot || !message.member) return;
  const settings = levelStore.getSettings(message.guild.id);
  const key = message.guild.id + ':' + message.author.id;
  const now = Date.now();
  const last = cooldowns.get(key) ?? 0;
  if (now - last < settings.cooldownSeconds * 1000) return;
  cooldowns.set(key, now);
  const beforeXp = levelStore.getXp(message.guild.id, message.author.id);
  const before = levelFromXp(beforeXp);
  const amount = randomInt(15, 26) * settings.xpRate;
  const total = levelStore.addXp(message.guild.id, message.author.id, amount);
  const after = levelFromXp(total);
  if (after.level <= before.level) return;

  const rewards = levelStore.listRewards(message.guild.id).filter((item) => item.level > before.level && item.level <= after.level);
  const botMember = message.guild.members.me;
  if (botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    for (const reward of rewards) {
      const role = await message.guild.roles.fetch(reward.role_id).catch(() => null);
      if (canSelfAssign(role, botMember)) {
        await message.member.roles.add(role, 'KIRTI level reward').catch((error) => console.error('[KIRTI] Level reward failed:', error));
      }
    }
  }

  const target = settings.levelUpChannelId
    ? await message.guild.channels.fetch(settings.levelUpChannelId).catch(() => null)
    : message.channel;
  if (target?.isTextBased() && botMember && target.permissionsFor(botMember)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    const embed = new EmbedBuilder().setColor(0x57f287).setTitle('Level up!')
      .setDescription('<@' + message.author.id + '> reached **Level ' + after.level + '**.')
      .setFooter({ text: 'KIRTI Leveling' });
    await target.send({ embeds: [embed], allowedMentions: { users: [message.author.id] } }).catch((error) => console.error('[KIRTI] Level-up message failed:', error));
  }
}
