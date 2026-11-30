export const name = 'command-catalog';
export const description = 'Module for searching and counting the complete KIRTI prefix command catalog.';
import { createTextPages, sendPaginatedMessage } from '../../utils/pagination.js';

export const category = 'General';

export const commands = [
  {
    name: 'command-count',
    description: 'Show the exact number of unique loaded prefix commands.',
    category: 'General',
    async execute(message, _args, client) {
      const count = client.prefixCommands?.size ?? 0;
      await message.reply(`KIRTI currently has **${count.toLocaleString('en-US')} unique prefix commands** loaded. Aliases are not included in this count.`);
    },
  },
  {
    name: 'command-search',
    description: 'Search prefix command names, descriptions, and categories.',
    category: 'General',
    async execute(message, args, client) {
      const query = args.join(' ').trim().toLowerCase();
      if (!query) return message.reply('Usage: +command-search <keyword>');
      const matches = [...(client.prefixCommands?.values() ?? [])]
        .filter((command) => command.name.includes(query)
          || command.description.toLowerCase().includes(query)
          || command.category.toLowerCase().includes(query))
        .sort((left, right) => left.name.localeCompare(right.name));
      if (!matches.length) return message.reply(`No commands found for "${query}".`);
      const lines = matches.map((command) => `**+${command.name}** · ${command.category} — ${command.description}`);
      await sendPaginatedMessage(message, createTextPages('Command search: ' + query, lines, { pageSize: 8 }));
    },
  },
];
