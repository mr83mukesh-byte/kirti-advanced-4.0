import { EmbedBuilder } from 'discord.js';

export const name = 'help';
export const description = 'Show available prefix commands, grouped by category.';
export const category = 'General';
export const aliases = [];

export async function execute(message, args, client) {
  const commands = [...(client.prefixCommands?.values() ?? [])]
    .sort((left, right) => left.category.localeCompare(right.category) || left.name.localeCompare(right.name));

  if (args[0]) {
    const requestedCategory = args.join(' ').toLowerCase();
    const categoryCommands = commands.filter((command) => command.category.toLowerCase() === requestedCategory);
    if (categoryCommands.length === 0) {
      const available = [...new Set(commands.map((command) => command.category))].sort();
      await message.reply(available.length
        ? `Unknown category. Available categories: ${available.join(', ')}.`
        : 'No prefix commands are currently available.');
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`${requestedCategory.replace(/\b\w/g, (letter) => letter.toUpperCase())} commands`)
      .setDescription(categoryCommands.map((command) => `**+${command.name}** — ${command.description}`).join('\n'));
    await message.reply({ embeds: [embed] });
    return;
  }

  const grouped = new Map();
  for (const command of commands) {
    if (!grouped.has(command.category)) grouped.set(command.category, []);
    grouped.get(command.category).push(command);
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('KIRTI Prefix Command Help')
    .setDescription('Use `+help <category>` to view a category. Prefix: `+`');

  for (const [category, categoryCommands] of grouped) {
    embed.addFields({
      name: category,
      value: categoryCommands.map((command) => `**+${command.name}** — ${command.description}`).join('\n'),
      inline: false,
    });
  }

  await message.reply({ embeds: [embed] });
}
