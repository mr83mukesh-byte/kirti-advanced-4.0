import { SlashCommandBuilder } from 'discord.js';

export const category = 'Study & Utility';
const number = (name, description) => (o) => o.setName(name).setDescription(description).setRequired(true);
const two = (name, description) => (s) => s.setName(name).setDescription(description)
  .addNumberOption(number('first', 'First number'))
  .addNumberOption(number('second', 'Second number'));
export const data = new SlashCommandBuilder()
  .setName('math')
  .setDescription('Perform common calculations without evaluating code.')
  .addSubcommand(two('add', 'Add two numbers.'))
  .addSubcommand(two('subtract', 'Subtract the second number from the first.'))
  .addSubcommand(two('multiply', 'Multiply two numbers.'))
  .addSubcommand(two('divide', 'Divide the first number by the second.'))
  .addSubcommand(two('power', 'Raise the first number to the second power.'))
  .addSubcommand(two('remainder', 'Find the remainder after division.'))
  .addSubcommand(two('percentage', 'Find what percentage the first number is of the second.'))
  .addSubcommand((s) => s.setName('average').setDescription('Calculate the average of 2–10 numbers.')
    .addStringOption((o) => o.setName('values').setDescription('Comma-separated numbers').setRequired(true).setMaxLength(500)))
  .addSubcommand((s) => s.setName('minimum').setDescription('Find the smallest of 2–10 numbers.')
    .addStringOption((o) => o.setName('values').setDescription('Comma-separated numbers').setRequired(true).setMaxLength(500)))
  .addSubcommand((s) => s.setName('maximum').setDescription('Find the largest of 2–10 numbers.')
    .addStringOption((o) => o.setName('values').setDescription('Comma-separated numbers').setRequired(true).setMaxLength(500)))
  .addSubcommand((s) => s.setName('round').setDescription('Round a number to 0–8 decimal places.')
    .addNumberOption(number('value', 'Number to round'))
    .addIntegerOption((o) => o.setName('places').setDescription('Decimal places').setMinValue(0).setMaxValue(8)))
  .addSubcommand((s) => s.setName('square-root').setDescription('Calculate a non-negative square root.')
    .addNumberOption(number('value', 'Number to calculate')))
  .addSubcommand((s) => s.setName('absolute').setDescription('Find the absolute value.')
    .addNumberOption(number('value', 'Number to calculate')))
  .addSubcommand((s) => s.setName('factorial').setDescription('Calculate factorial for an integer from 0 to 18.')
    .addIntegerOption((o) => o.setName('value').setDescription('Whole number from 0 to 18').setRequired(true).setMinValue(0).setMaxValue(18)));

function parseValues(raw) {
  const values = raw.split(',').map((part) => Number(part.trim()));
  if (values.length < 2 || values.length > 10 || values.some((value) => !Number.isFinite(value))) {
    throw new Error('Enter 2–10 valid numbers separated by commas.');
  }
  return values;
}
function resultText(value) {
  if (!Number.isFinite(value)) return 'That calculation is outside the supported numeric range.';
  return '**Result:** `' + Number(value.toPrecision(12)).toString() + '`';
}
export async function execute(interaction) {
  const action = interaction.options.getSubcommand();
  if (['average', 'minimum', 'maximum'].includes(action)) {
    try {
      const values = parseValues(interaction.options.getString('values', true));
      const result = action === 'average' ? values.reduce((a, b) => a + b, 0) / values.length
        : action === 'minimum' ? Math.min(...values) : Math.max(...values);
      return interaction.reply({ content: resultText(result), ephemeral: true });
    } catch (error) {
      return interaction.reply({ content: error.message, ephemeral: true });
    }
  }
  if (action === 'round') {
    const value = interaction.options.getNumber('value', true);
    const places = interaction.options.getInteger('places') ?? 0;
    const factor = 10 ** places;
    return interaction.reply({ content: resultText(Math.round((value + Number.EPSILON) * factor) / factor), ephemeral: true });
  }
  if (action === 'square-root' || action === 'absolute') {
    const value = interaction.options.getNumber('value', true);
    if (action === 'square-root' && value < 0) return interaction.reply({ content: 'Square root requires a non-negative number.', ephemeral: true });
    return interaction.reply({ content: resultText(action === 'square-root' ? Math.sqrt(value) : Math.abs(value)), ephemeral: true });
  }
  if (action === 'factorial') {
    const value = interaction.options.getInteger('value', true);
    let result = 1;
    for (let i = 2; i <= value; i++) result *= i;
    return interaction.reply({ content: resultText(result), ephemeral: true });
  }
  const a = interaction.options.getNumber('first', true);
  const b = interaction.options.getNumber('second', true);
  let result;
  if (action === 'add') result = a + b;
  else if (action === 'subtract') result = a - b;
  else if (action === 'multiply') result = a * b;
  else if (action === 'divide') {
    if (b === 0) return interaction.reply({ content: 'Division by zero is not allowed.', ephemeral: true });
    result = a / b;
  } else if (action === 'power') result = a ** b;
  else if (action === 'remainder') {
    if (b === 0) return interaction.reply({ content: 'Remainder by zero is not allowed.', ephemeral: true });
    result = a % b;
  } else if (action === 'percentage') {
    if (b === 0) return interaction.reply({ content: 'The second number cannot be zero.', ephemeral: true });
    result = (a / b) * 100;
  }
  return interaction.reply({ content: resultText(result) + (action === 'percentage' ? '%' : ''), ephemeral: true });
}
