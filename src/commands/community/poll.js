import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

export const category = 'Community';
export const botPermissions = [PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions];
export const data = new SlashCommandBuilder().setName('poll').setDescription('Create a simple emoji poll.')
  .addStringOption((option) => option.setName('question').setDescription('Poll question').setMinLength(1).setMaxLength(4096).setRequired(true));
export async function execute(interaction) {
  const question = interaction.options.getString('question', true).trim();
  if (!question) return interaction.reply({ content: 'Poll question cannot be empty.', ephemeral: true });
  const poll = await interaction.reply({
    embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('📊 Poll').setDescription(question).setFooter({ text: `Started by ${interaction.user.tag}` })],
    fetchReply: true,
  });
  await poll.react('✅');
  await poll.react('❌');
}
