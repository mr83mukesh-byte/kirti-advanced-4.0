import { SlashCommandBuilder } from 'discord.js';

export const category = 'General';
export const data = new SlashCommandBuilder()
  .setName('command')
  .setDescription('Search and inspect KIRTI prefix and slash commands.')
  .addSubcommand((subcommand) => subcommand.setName('search').setDescription('Search the full command catalog.')
    .addStringOption((option) => option.setName('query').setDescription('Command name, category or keyword').setRequired(true).setAutocomplete(true)))
  .addSubcommand((subcommand) => subcommand.setName('info').setDescription('Show details for one command.')
    .addStringOption((option) => option.setName('name').setDescription('Select a command').setRequired(true).setAutocomplete(true)))
  .addSubcommand((subcommand) => subcommand.setName('count').setDescription('Show loaded prefix commands and slash actions.'));

function slashEntries(client) {
  const entries = [];
  for (const command of client.commands?.values() ?? []) {
    const definition = command.data.toJSON();
    const walk = (options, parent = '') => {
      for (const option of options ?? []) {
        if (option.type === 1) entries.push({ key: '/' + definition.name + (parent ? ' ' + parent : '') + ' ' + option.name, description: option.description, category: command.category ?? 'Other' });
        else if (option.type === 2) walk(option.options, option.name);
      }
    };
    const options = definition.options ?? [];
    if (options.some((option) => option.type === 1 || option.type === 2)) walk(options);
    else entries.push({ key: '/' + definition.name, description: definition.description, category: command.category ?? 'Other' });
  }
  return entries;
}
function catalog(client) {
  const prefix = [...(client.prefixCommands?.values() ?? [])].map((command) => ({ key: '+' + command.name, description: command.description, category: command.category, kind: 'prefix' }));
  const slash = slashEntries(client).map((command) => ({ ...command, kind: 'slash' }));
  return [...prefix, ...slash];
}
export async function autocomplete(interaction, client) {
  const focused = interaction.options.getFocused(true);
  if (focused.name !== 'query' && focused.name !== 'name') return interaction.respond([]);
  const query = String(focused.value ?? '').toLowerCase();
  const matches = catalog(client).filter((entry) => entry.key.toLowerCase().includes(query) || entry.description.toLowerCase().includes(query) || entry.category.toLowerCase().includes(query))
    .sort((a, b) => a.key.localeCompare(b.key)).slice(0, 25);
  await interaction.respond(matches.map((entry) => ({ name: (entry.key + ' · ' + entry.description).slice(0, 100), value: entry.key.slice(0, 100) })));
}
export async function execute(interaction, client) {
  const action = interaction.options.getSubcommand();
  const entries = catalog(client);
  if (action === 'count') {
    const prefixCount = client.prefixCommands?.size ?? 0;
    const slashCount = slashEntries(client).length;
    return interaction.reply({ content: '**KIRTI command catalog**\nPrefix commands: **' + prefixCount.toLocaleString('en-US') + '**\nSlash actions: **' + slashCount.toLocaleString('en-US') + '**\nSearchable entries: **' + entries.length.toLocaleString('en-US') + '**\nTop-level global slash commands: **' + (client.commands?.size ?? 0) + '**', ephemeral: true });
  }
  const selected = interaction.options.getString(action === 'search' ? 'query' : 'name', true).trim();
  if (action === 'info') {
    const exact = entries.find((entry) => entry.key.toLowerCase() === selected.toLowerCase());
    if (!exact) return interaction.reply({ content: 'Command not found. Try /command search.', ephemeral: true });
    return interaction.reply({ content: '**' + exact.key + '**\nCategory: ' + exact.category + '\nType: ' + exact.kind + '\n' + exact.description, ephemeral: true });
  }
  const query = selected.toLowerCase();
  const matches = entries.filter((entry) => entry.key.toLowerCase().includes(query) || entry.description.toLowerCase().includes(query) || entry.category.toLowerCase().includes(query))
    .sort((a, b) => a.key.localeCompare(b.key)).slice(0, 20);
  if (!matches.length) return interaction.reply({ content: 'No commands matched "' + selected.slice(0, 80) + '". Try another keyword.', ephemeral: true });
  const lines = [];
  let length = 0;
  for (const entry of matches) {
    const line = '**' + entry.key + '** · ' + entry.category + ' — ' + entry.description;
    if (length + line.length + 1 > 1800) break;
    lines.push(line);
    length += line.length + 1;
  }
  return interaction.reply({ content: '**Command search: ' + selected.slice(0, 80) + '**\n' + lines.join('\n'), ephemeral: true });
}
