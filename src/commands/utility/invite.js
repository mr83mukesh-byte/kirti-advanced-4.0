import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

export const category = 'Utility';
export const botPermissions = [PermissionFlagsBits.CreateInstantInvite];
export const data = new SlashCommandBuilder().setName('invite').setDescription('Create a permanent server invitation link.');
export async function execute(interaction) {
  if (!interaction.guild || !interaction.channel?.isTextBased() || interaction.channel.isDMBased()) {
    return interaction.reply({ content: 'This command can only be used in a server text channel.', ephemeral: true });
  }
  const invite = await interaction.channel.createInvite({ maxAge: 0, maxUses: 0, reason: `Requested by ${interaction.user.tag}` });
  await interaction.reply({ content: `Server invite: ${invite.url}`, ephemeral: true });
}
