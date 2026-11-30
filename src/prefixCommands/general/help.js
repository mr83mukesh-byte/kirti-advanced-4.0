import { EmbedBuilder } from 'discord.js';

export const name = 'help';
export const description = 'Show available prefix commands, grouped by category with pagination.';
export const category = 'General';
export const aliases = [];

export async function execute(message, args, client) {
  const commands = [...(client.prefixCommands?.values() ?? [])]
    .sort((left, right) => left.category.localeCompare(right.category) || left.name.localeCompare(right.name));

  if (args.length) {
    const possiblePage = Number(args.at(-1));
    const hasPage = Number.isInteger(possiblePage) && possiblePage > 0;
    const categoryParts = hasPage ? args.slice(0, -1) : args;
    const requestedCategory = categoryParts.join(' ').toLowerCase();
    const categoryCommands = commands.filter((command) => command.category.toLowerCase() === requestedCategory);
    if (!categoryCommands.length) {
      const available = [...new Set(commands.map((command) => command.category))].sort();
      await message.reply(available.length
        ? `Unknown category. Available categories: ${available.join(', ')}.`
        : 'No prefix commands are currently available.');
      return;
    }

    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(categoryCommands.length / pageSize));
    const page = hasPage ? possiblePage : 1;
    if (page > totalPages) return message.reply(`That category has ${totalPages} page(s). Use +help ${requestedCategory} ${totalPages}.`);
    const pageCommands = categoryCommands.slice((page - 1) * pageSize, page * pageSize);
    const embed = new EmbedBuilder().setColor(0x5865f2)
      .setTitle(`${requestedCategory.replace(/\\b\\w/g, (letter) => letter.toUpperCase())} commands`)
      .setDescription(pageCommands.map((command) => `**+${command.name}** — ${command.description}`).join('\\n'))
      .setFooter({ text: `Page ${page}/${totalPages} · ${categoryCommands.length} commands · Use +help ${requestedCategory} <page>` });
    await message.reply({ embeds: [embed] });
    return;
  }

  const grouped = new Map();
  for (const command of commands) {
    if (!grouped.has(command.category)) grouped.set(command.category, []);
    grouped.get(command.category).push(command);
  }
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('KIRTI Prefix Command Help')
    .setDescription(`Loaded **${commands.length.toLocaleString('en-US')}** unique prefix commands. Use \`+help <category> [page]\` to browse. Prefix: \`+\``);
  for (const [category, categoryCommands] of [...grouped].slice(0, 25)) {
    embed.addFields({
      name: `${category} · ${categoryCommands.length}`,
      value: `Use +help ${category.toLowerCase()} 1`,
      inline: true,
    });
  }
  await message.reply({ embeds: [embed] });
}
