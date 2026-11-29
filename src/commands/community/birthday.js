import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { communityStore } from '../../database/community.js';

export const category = 'Community';
export const data = new SlashCommandBuilder()
  .setName('birthday')
  .setDescription('Set birthdays and configure birthday announcements.')
  .addSubcommand((s) => s.setName('set').setDescription('Save your birthday as MM-DD.')
    .addStringOption((o) => o.setName('date').setDescription('Month and day, e.g. 11-05').setRequired(true).setMaxLength(5)))
  .addSubcommand((s) => s.setName('channel').setDescription('Set the birthday announcement channel.')
    .addChannelOption((o) => o.setName('channel').setDescription('Birthday channel').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((s) => s.setName('list').setDescription('List registered birthdays.'));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
  try {
    const action = interaction.options.getSubcommand();
    if (action === 'set') {
      const raw = interaction.options.getString('date', true);
      const match = raw.match(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
      if (!match) return interaction.reply({ content: 'Use MM-DD, for example 11-05.', ephemeral: true });
      communityStore.setBirthday(interaction.guild.id, interaction.user.id, Number(match[1]), Number(match[2]));
      return interaction.reply({ content: 'Birthday saved as ' + raw + '.', ephemeral: true });
    }
    if (action === 'channel') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'Manage Server permission is required.', ephemeral: true });
      const channel = interaction.options.getChannel('channel', true);
      communityStore.saveSettings(interaction.guild.id, { birthdayChannelId: channel.id });
      return interaction.reply({ content: 'Birthday announcements will be posted in ' + channel + '.', ephemeral: true });
    }
    const rows = communityStore.listBirthdays(interaction.guild.id);
    return interaction.reply({ ephemeral: true, content: rows.length ? rows.map((row) => '<@' + row.member_id + '> — ' + String(row.month).padStart(2, '0') + '-' + String(row.day).padStart(2, '0')).join('\n') : 'No birthdays registered.' });
  } catch (error) {
    return interaction.reply({ content: error.message || 'Birthday action failed.', ephemeral: true });
  }
}
