import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

export const category = 'Utility';
export const userPermissions = [PermissionFlagsBits.ManageMessages];
export const botPermissions = [PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
export const data = new SlashCommandBuilder().setName('embed').setDescription('Send a simple titled embed.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .addStringOption((option) => option.setName('title').setDescription('Embed title').setMinLength(1).setMaxLength(256).setRequired(true))
  .addStringOption((option) => option.setName('description').setDescription('Embed description').setMinLength(1).setMaxLength(4096).setRequired(true));
export async function execute(interaction) {
  const title = interaction.options.getString('title', true).trim();
  const description = interaction.options.getString('description', true).trim();
  if (!title || !description) return interaction.reply({ content: 'Title and description cannot be empty.', ephemeral: true });
  await interaction.reply({ content: 'Embed sent.', ephemeral: true });
  await interaction.channel.send({
    embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(title).setDescription(description)],
    allowedMentions: { parse: [] },
  });
}
