import { SlashCommandBuilder } from 'discord.js';
import { EmbedBuilder } from 'discord.js';
export const category = 'Member';
export const data = new SlashCommandBuilder().setName('userinfo').setDescription('Show information about a user.')
  .addUserOption(option => option.setName('user').setDescription('User; defaults to you.').setRequired(false));
export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'This command requires a server.', ephemeral: true });
  const user = interaction.options.getUser('user') ?? interaction.user;
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (!member) return interaction.reply({ content: 'Could not find that member.', ephemeral: true });
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(user.tag).setThumbnail(user.displayAvatarURL({ size: 256 }))
    .addFields({ name: 'User ID', value: user.id, inline: true },
      { name: 'Joined', value: member.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Unknown', inline: true },
      { name: 'Account created', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true });
  await interaction.reply({ embeds: [embed] });
}
