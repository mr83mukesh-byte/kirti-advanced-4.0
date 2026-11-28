import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

export const category = 'Utility';
export const userPermissions = [PermissionFlagsBits.ManageMessages];
export const botPermissions = [PermissionFlagsBits.SendMessages];
export const data = new SlashCommandBuilder().setName('say').setDescription('Send a plain-text message as KIRTI.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .addStringOption((option) => option.setName('message').setDescription('Text to send').setMinLength(1).setMaxLength(2000).setRequired(true));
export async function execute(interaction) {
  const content = interaction.options.getString('message', true).trim();
  if (!content) return interaction.reply({ content: 'Message cannot be empty.', ephemeral: true });
  await interaction.reply({ content: 'Message sent.', ephemeral: true });
  await interaction.channel.send({ content, allowedMentions: { parse: [] } });
}
