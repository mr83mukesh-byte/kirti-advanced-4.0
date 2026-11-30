import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { sendPaginatedInteraction } from '../../utils/pagination.js';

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
  const groups = [];
  for (let index = 0; index < fields.length; index += 5) groups.push(fields.slice(index, index + 5));
  if (!groups.length) groups.push([]);
  const embeds = groups.map((group) => {
    const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('KIRTI Slash Command Help')
      .setDescription('Browse the available slash actions. Use the command name and choose an action from Discord’s menu.')
      .setFooter({ text: commands.length + ' top-level commands · ' + actionCount + ' slash actions' });
    if (group.length) embed.addFields(group);
    else embed.setDescription('No slash commands are currently loaded.');
    return embed;
  });
  await sendPaginatedInteraction(interaction, embeds, { ephemeral: true });
}
