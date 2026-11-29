import { SlashCommandBuilder } from 'discord.js';

export const category = 'Utility';
export const data = new SlashCommandBuilder()
  .setName('text')
  .setDescription('Transform and analyze text.')
  .addSubcommand((s) => s.setName('uppercase').setDescription('Convert text to uppercase.')
    .addStringOption((o) => o.setName('value').setDescription('Text to convert').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('lowercase').setDescription('Convert text to lowercase.')
    .addStringOption((o) => o.setName('value').setDescription('Text to convert').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('titlecase').setDescription('Capitalize the start of each word.')
    .addStringOption((o) => o.setName('value').setDescription('Text to convert').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('reverse').setDescription('Reverse text.')
    .addStringOption((o) => o.setName('value').setDescription('Text to reverse').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('trim').setDescription('Remove extra whitespace at the beginning and end.')
    .addStringOption((o) => o.setName('value').setDescription('Text to trim').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('word-count').setDescription('Count words.')
    .addStringOption((o) => o.setName('value').setDescription('Text to analyze').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('character-count').setDescription('Count characters, with and without spaces.')
    .addStringOption((o) => o.setName('value').setDescription('Text to analyze').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('line-count').setDescription('Count lines.')
    .addStringOption((o) => o.setName('value').setDescription('Text to analyze').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('deduplicate-lines').setDescription('Remove duplicate lines while preserving order.')
    .addStringOption((o) => o.setName('value').setDescription('Text with one item per line').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('sort-lines').setDescription('Sort lines alphabetically.')
    .addStringOption((o) => o.setName('value').setDescription('Text with one item per line').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('replace').setDescription('Replace literal text (not a regular expression).')
    .addStringOption((o) => o.setName('value').setDescription('Original text').setRequired(true).setMaxLength(1200))
    .addStringOption((o) => o.setName('find').setDescription('Text to find').setRequired(true).setMaxLength(100))
    .addStringOption((o) => o.setName('with').setDescription('Replacement text').setRequired(true).setMaxLength(100)))
  .addSubcommand((s) => s.setName('slug').setDescription('Turn text into a simple URL-friendly slug.')
    .addStringOption((o) => o.setName('value').setDescription('Text to convert').setRequired(true).setMaxLength(300)))
  .addSubcommand((s) => s.setName('word-frequency').setDescription('Show the 10 most common words.')
    .addStringOption((o) => o.setName('value').setDescription('Text to analyze').setRequired(true).setMaxLength(1800)));

const getValue = (interaction) => interaction.options.getString('value', true);
const safeReply = (value) => ({ content: String(value).slice(0, 1900), ephemeral: true, allowedMentions: { parse: [] } });
export async function execute(interaction) {
  const action = interaction.options.getSubcommand();
  const value = getValue(interaction);
  let output = '';
  if (action === 'uppercase') output = value.toLocaleUpperCase();
  else if (action === 'lowercase') output = value.toLocaleLowerCase();
  else if (action === 'titlecase') output = value.toLocaleLowerCase().replace(/\b[\p{L}\p{N}]/gu, (letter) => letter.toLocaleUpperCase());
  else if (action === 'reverse') output = Array.from(value).reverse().join('');
  else if (action === 'trim') output = value.trim();
  else if (action === 'word-count') output = 'Word count: **' + (value.trim() ? value.trim().split(/\s+/u).length : 0) + '**';
  else if (action === 'character-count') output = 'Characters: **' + Array.from(value).length + '**\nWithout whitespace: **' + Array.from(value.replace(/\s/gu, '')).length + '**';
  else if (action === 'line-count') output = 'Line count: **' + (value ? value.split(/\r?\n/u).length : 0) + '**';
  else if (action === 'deduplicate-lines') output = [...new Set(value.split(/\r?\n/u))].join('\n');
  else if (action === 'sort-lines') output = value.split(/\r?\n/u).sort((a, b) => a.localeCompare(b)).join('\n');
  else if (action === 'replace') {
    const find = interaction.options.getString('find', true);
    const replacement = interaction.options.getString('with', true);
    output = value.split(find).join(replacement);
  } else if (action === 'slug') output = value.normalize('NFKD').replace(/[\u0300-\u036f]/gu, '').toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '');
  else if (action === 'word-frequency') {
    const counts = new Map();
    for (const word of value.toLocaleLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []) counts.set(word, (counts.get(word) ?? 0) + 1);
    output = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10).map(([word, count], index) => (index + 1) + '. ' + word + ' — ' + count).join('\n') || 'No words found.';
  }
  return interaction.reply(safeReply(output || 'No output was produced.'));
}
