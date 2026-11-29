import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';

export const category = 'General';
export const data = new SlashCommandBuilder().setName('help').setDescription('Show slash commands and their available actions.');

export async function execute(interaction, client) {
  const commands = [...(client.commands?.values() ?? [])]
    .sort((a, b) => (a.category ?? 'Other').localeCompare(b.category ?? 'Other') || a.data.name.localeCompare(b.data.name));
  const grouped = new Map();
  let actionCount = 0;

  for (const command of commands) {
    const definition = command.data.toJSON();
    const options = definition.options ?? [];
    const subcommands = options.filter((option) => option.type === 1);
    const groups = options.filter((option) => option.type === 2);
    const lines = [];
    if (subcommands.length) {
      for (const subcommand of subcommands) {
        lines.push('**/' + definition.name + ' ' + subcommand.name + '** — ' + subcommand.description);
        actionCount++;
      }
      for (const group of groups) {
        for (const subcommand of group.options ?? []) {
          lines.push('**/' + definition.name + ' ' + group.name + ' ' + subcommand.name + '** — ' + subcommand.description);
          actionCount++;
        }
      }
    } else {
      lines.push('**/' + definition.name + '** — ' + definition.description);
      actionCount++;
    }
    const categoryName = command.category ?? 'Other';
    if (!grouped.has(categoryName)) grouped.set(categoryName, []);
    grouped.get(categoryName).push(...lines);
  }

  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('KIRTI Slash Command Help')
    .setDescription('Browse the available slash actions. Use the command name and choose an action from Discord’s menu.')
    .setFooter({ text: commands.length + ' top-level commands · ' + actionCount + ' slash actions' });
  const fields = [];
  for (const [categoryName, lines] of grouped) {
    let chunk = [];
    let length = 0;
    let part = 1;
    for (const line of lines) {
      const lineLength = line.length + 1;
      if (length + lineLength > 950 && chunk.length) {
        fields.push({ name: part === 1 ? categoryName : categoryName + ' (continued)', value: chunk.join('\n'), inline: false });
        chunk = [];
        length = 0;
        part++;
      }
      chunk.push(line);
      length += lineLength;
    }
    if (chunk.length) fields.push({ name: part === 1 ? categoryName : categoryName + ' (continued)', value: chunk.join('\n'), inline: false });
  }
  if (!fields.length) embed.setDescription('No slash commands are currently loaded.');
  embed.addFields(fields.slice(0, 25));
  await interaction.reply({ embeds: [embed], ephemeral: true });
}
