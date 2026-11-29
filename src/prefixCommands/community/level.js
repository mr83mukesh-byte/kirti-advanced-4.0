import { PermissionFlagsBits } from 'discord.js';
import { levelStore } from '../../database/levels.js';
import { levelFromXp } from '../../features/levels.js';
import { canSelfAssign } from '../../features/serverManagement.js';
import { assertRoleIsManageable } from '../../roles/management.js';

export const name = 'level';
export const description = 'View XP profiles, leaderboard and configure leveling.';
export const category = 'Community';

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'profile', ...values] = args;
  try {
    if (action === 'profile') {
      const target = message.mentions.users.first() ?? message.author;
      const xp = levelStore.getXp(message.guild.id, target.id);
      const progress = levelFromXp(xp);
      return message.reply(target.username + ' · Level ' + progress.level + ' · ' + xp + ' XP · ' + progress.current + '/' + progress.required + ' to next level.');
    }
    if (action === 'leaderboard') {
      const rows = levelStore.leaderboard(message.guild.id);
      return message.reply(rows.length ? rows.map((row, index) => (index + 1) + '. <@' + row.member_id + '> — ' + row.xp + ' XP').join('\n') : 'No XP recorded yet.');
    }
    if (action === 'settings') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const rate = Number(values[0]);
      const cooldownSeconds = Number(values[1]);
      const current = levelStore.getSettings(message.guild.id);
      const updated = levelStore.saveSettings(message.guild.id, {
        xpRate: values[0] ? rate : current.xpRate,
        cooldownSeconds: values[1] ? cooldownSeconds : current.cooldownSeconds,
      });
      return message.reply('Level settings saved: ' + updated.xpRate + 'x XP, ' + updated.cooldownSeconds + 's cooldown.');
    }
    if (action === 'reward') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageRoles)) return message.reply('Manage Roles permission is required.');
      const level = Number(values[0]);
      const roleId = values[1]?.match(/^<@&(\d{17,20})>$/)?.[1] ?? values[1];
      const role = await message.guild.roles.fetch(roleId).catch(() => null);
      const bot = message.guild.members.me;
      if (!role || !Number.isInteger(level)) return message.reply('Usage: +level reward <level> <role-id>.');
      assertRoleIsManageable({ guild: message.guild, actor: message.member, botMember: bot, role, requireRolePermissions: true });
      if (!canSelfAssign(role, bot)) return message.reply('Level rewards cannot grant elevated management or moderation permissions.');
      levelStore.setReward(message.guild.id, level, role.id);
      return message.reply('Level ' + level + ' reward set to ' + role + '.');
    }
    return message.reply('Usage: +level profile|leaderboard|settings <rate> <cooldown>|reward <level> <role>');
  } catch (error) {
    return message.reply(error.message || 'Level command failed.');
  }
}
