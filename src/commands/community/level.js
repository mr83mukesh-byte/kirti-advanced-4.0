import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { levelStore } from '../../database/levels.js';
import { levelFromXp } from '../../features/levels.js';
import { canSelfAssign } from '../../features/serverManagement.js';
import { assertRoleIsManageable } from '../../roles/management.js';

export const category = 'Community';
export const data = new SlashCommandBuilder()
  .setName('level')
  .setDescription('View XP, leaderboard and leveling settings.')
  .addSubcommand((s) => s.setName('profile').setDescription('View your or another member XP profile.')
    .addUserOption((o) => o.setName('member').setDescription('Member to inspect')))
  .addSubcommand((s) => s.setName('leaderboard').setDescription('Show the top 10 members by XP.'))
  .addSubcommand((s) => s.setName('settings').setDescription('Configure XP rate and cooldown.')
    .addIntegerOption((o) => o.setName('rate').setDescription('XP multiplier (1–5)').setMinValue(1).setMaxValue(5))
    .addIntegerOption((o) => o.setName('cooldown').setDescription('Seconds between XP awards (30–300)').setMinValue(30).setMaxValue(300))
    .addChannelOption((o) => o.setName('channel').setDescription('Level-up channel; omit to keep current')))
  .addSubcommand((s) => s.setName('reward').setDescription('Set a role reward for a level.')
    .addIntegerOption((o) => o.setName('level').setDescription('Required level').setRequired(true).setMinValue(1).setMaxValue(500))
    .addRoleOption((o) => o.setName('role').setDescription('Reward role').setRequired(true)));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  const action = interaction.options.getSubcommand();
  try {
    if (action === 'profile') {
      const user = interaction.options.getUser('member') ?? interaction.user;
      const xp = levelStore.getXp(interaction.guild.id, user.id);
      const progress = levelFromXp(xp);
      const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(user.username + ' — Level Profile')
        .setThumbnail(user.displayAvatarURL({ size: 128 }))
        .addFields(
          { name: 'Level', value: String(progress.level), inline: true },
          { name: 'Total XP', value: String(xp), inline: true },
          { name: 'Progress', value: progress.current + ' / ' + progress.required + ' XP', inline: true },
        );
      return interaction.reply({ embeds: [embed] });
    }
    if (action === 'leaderboard') {
      const rows = levelStore.leaderboard(interaction.guild.id);
      const lines = rows.map((row, index) => (index + 1) + '. <@' + row.member_id + '> — ' + row.xp + ' XP');
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('KIRTI XP Leaderboard').setDescription(lines.join('\n') || 'No XP recorded yet.')] });
    }
    if (action === 'settings') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required.', ephemeral: true });
      const current = levelStore.getSettings(interaction.guild.id);
      const rate = interaction.options.getInteger('rate') ?? current.xpRate;
      const cooldownSeconds = interaction.options.getInteger('cooldown') ?? current.cooldownSeconds;
      const channel = interaction.options.getChannel('channel');
      const updated = levelStore.saveSettings(interaction.guild.id, { xpRate: rate, cooldownSeconds, levelUpChannelId: channel?.id ?? current.levelUpChannelId });
      return interaction.reply({ ephemeral: true, content: 'Level settings saved. XP rate: ' + updated.xpRate + 'x · cooldown: ' + updated.cooldownSeconds + 's · level-up channel: ' + (updated.levelUpChannelId ? '<#' + updated.levelUpChannelId + '>' : 'current channel') });
    }
    if (action === 'reward') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) return interaction.reply({ content: 'Manage Roles permission is required.', ephemeral: true });
      const level = interaction.options.getInteger('level', true);
      const role = interaction.options.getRole('role', true);
      const bot = interaction.guild.members.me;
      const actor = await interaction.guild.members.fetch(interaction.user.id);
      assertRoleIsManageable({ guild: interaction.guild, actor, botMember: bot, role, requireRolePermissions: true });
      if (!canSelfAssign(role, bot)) throw new Error('Level rewards cannot grant elevated management or moderation permissions.');
      levelStore.setReward(interaction.guild.id, level, role.id);
      return interaction.reply({ ephemeral: true, content: 'Level ' + level + ' reward set to ' + role + '.' });
    }
  } catch (error) {
    return interaction.reply({ ephemeral: true, content: error.message || 'Level command failed.' });
  }
}
