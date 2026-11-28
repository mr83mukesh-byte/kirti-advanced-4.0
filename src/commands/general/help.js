import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';

export const category = 'General';
export const data = new SlashCommandBuilder().setName('help').setDescription('Show available slash commands by category.');

export async function execute(interaction, client) {
  const commands = [...(client.commands?.values() ?? [])]
    .sort((a, b) => (a.category ?? 'Other').localeCompare(b.category ?? 'Other') || a.data.name.localeCompare(b.data.name));
  const grouped = new Map();
  for (const command of commands) {
    const categoryName = command.category ?? 'Other';
    if (!grouped.has(categoryName)) grouped.set(categoryName, []);
    grouped.get(categoryName).push(`**/${command.data.name}** — ${command.data.description}`);
  }
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('KIRTI Slash Command Help');
  const fields = [...grouped].map(([name, lines]) => ({ name, value: lines.join('\n').slice(0, 1024), inline: false }));
  if (!fields.length) embed.setDescription('No slash commands are currently loaded.');
  else embed.addFields(fields.slice(0, 25));
  await interaction.reply({ embeds: [embed], ephemeral: true });
}
