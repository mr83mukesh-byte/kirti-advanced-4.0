import { SlashCommandBuilder } from 'discord.js';

export const category = 'Utility';

export const data = new SlashCommandBuilder()
  .setName('utility')
  .setDescription('Quick text, random and timestamp utilities.')
  .addSubcommand((s) => s.setName('coinflip').setDescription('Flip a virtual coin.'))
  .addSubcommand((s) => s.setName('dice').setDescription('Roll a die with 2–100 sides.')
    .addIntegerOption((o) => o.setName('sides').setDescription('Number of sides').setRequired(true).setMinValue(2).setMaxValue(100)))
  .addSubcommand((s) => s.setName('random').setDescription('Generate a random whole number.')
    .addIntegerOption((o) => o.setName('minimum').setDescription('Minimum value').setRequired(true).setMinValue(-1000000).setMaxValue(1000000))
    .addIntegerOption((o) => o.setName('maximum').setDescription('Maximum value').setRequired(true).setMinValue(-1000000).setMaxValue(1000000)))
  .addSubcommand((s) => s.setName('choose').setDescription('Choose one item from a | separated list.')
    .addStringOption((o) => o.setName('options').setDescription('At least two options separated by |').setRequired(true).setMaxLength(1000)))
  .addSubcommand((s) => s.setName('reverse').setDescription('Reverse a text string.')
    .addStringOption((o) => o.setName('text').setDescription('Text to reverse').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('count').setDescription('Count characters and words in text.')
    .addStringOption((o) => o.setName('text').setDescription('Text to count').setRequired(true).setMaxLength(1800)))
  .addSubcommand((s) => s.setName('timestamp').setDescription('Convert a Unix timestamp to Discord time formats.')
    .addIntegerOption((o) => o.setName('unix').setDescription('Unix timestamp in seconds').setRequired(true).setMinValue(0).setMaxValue(4102444800)))
  .addSubcommand((s) => s.setName('snowflake').setDescription('Get the creation time encoded in a Discord ID.')
    .addStringOption((o) => o.setName('id').setDescription('17–20 digit Discord ID').setRequired(true).setMinLength(17).setMaxLength(20)));

const pick = (items) => items[Math.floor(Math.random() * items.length)];

export async function execute(interaction) {
  const action = interaction.options.getSubcommand();
  if (action === 'coinflip') {
    return interaction.reply({ content: '**Coin flip:** ' + pick(['Heads 🪙', 'Tails 🪙']), ephemeral: true });
  }
  if (action === 'dice') {
    const sides = interaction.options.getInteger('sides', true);
    return interaction.reply({ content: '🎲 You rolled **' + (1 + Math.floor(Math.random() * sides)) + '** (d' + sides + ').', ephemeral: true });
  }
  if (action === 'random') {
    const min = interaction.options.getInteger('minimum', true);
    const max = interaction.options.getInteger('maximum', true);
    if (min > max) return interaction.reply({ content: 'Minimum cannot be greater than maximum.', ephemeral: true });
    return interaction.reply({ content: '🎲 Random number: **' + (min + Math.floor(Math.random() * (max - min + 1))) + '**', ephemeral: true });
  }
  if (action === 'choose') {
    const options = interaction.options.getString('options', true).split('|').map((item) => item.trim()).filter(Boolean);
    if (options.length < 2) return interaction.reply({ content: 'Provide at least two options separated by |.', ephemeral: true });
    if (options.length > 30) return interaction.reply({ content: 'Use 30 options or fewer.', ephemeral: true });
    return interaction.reply({ content: 'I choose: **' + pick(options).slice(0, 180) + '**', ephemeral: true });
  }
  if (action === 'reverse') {
    const value = interaction.options.getString('text', true);
    return interaction.reply({ content: Array.from(value).reverse().join(''), ephemeral: true, allowedMentions: { parse: [] } });
  }
  if (action === 'count') {
    const value = interaction.options.getString('text', true);
    const words = value.trim() ? value.trim().split(/\s+/u).length : 0;
    return interaction.reply({ content: 'Characters: **' + Array.from(value).length + '**\nWords: **' + words + '**\nLines: **' + (value ? value.split(/\r?\n/u).length : 0) + '**', ephemeral: true });
  }
  if (action === 'timestamp') {
    const unix = interaction.options.getInteger('unix', true);
    const date = new Date(unix * 1000);
    if (!Number.isFinite(date.getTime())) return interaction.reply({ content: 'That timestamp is invalid.', ephemeral: true });
    return interaction.reply({ content: 'Discord timestamp: <t:' + unix + ':F>\nRelative: <t:' + unix + ':R>\nUTC: ' + date.toISOString(), ephemeral: true });
  }
  if (action === 'snowflake') {
    const id = interaction.options.getString('id', true);
    if (!/^\d{17,20}$/u.test(id)) return interaction.reply({ content: 'Enter a valid 17–20 digit Discord ID.', ephemeral: true });
    const milliseconds = Number((BigInt(id) >> 22n) + 1420070400000n);
    const date = new Date(milliseconds);
    if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 2015 || date.getUTCFullYear() > 2100) {
      return interaction.reply({ content: 'That ID does not contain a valid Discord creation timestamp.', ephemeral: true });
    }
    return interaction.reply({ content: 'ID created: <t:' + Math.floor(milliseconds / 1000) + ':F> (<t:' + Math.floor(milliseconds / 1000) + ':R>)', ephemeral: true });
  }
}
