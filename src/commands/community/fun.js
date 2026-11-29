import { randomInt } from 'node:crypto';
import { SlashCommandBuilder } from 'discord.js';

export const category = 'Community';
export const data = new SlashCommandBuilder()
  .setName('fun')
  .setDescription('Play lightweight community games.')
  .addSubcommand((s) => s.setName('coinflip').setDescription('Flip a coin.'))
  .addSubcommand((s) => s.setName('roll').setDescription('Roll a die with 2–100 sides.')
    .addIntegerOption((o) => o.setName('sides').setDescription('Number of sides').setMinValue(2).setMaxValue(100)))
  .addSubcommand((s) => s.setName('magic8ball').setDescription('Ask the magic 8-ball a question.')
    .addStringOption((o) => o.setName('question').setDescription('Your question').setRequired(true).setMaxLength(300)))
  .addSubcommand((s) => s.setName('choose').setDescription('Choose randomly from comma-separated options.')
    .addStringOption((o) => o.setName('options').setDescription('At least two options, separated by commas').setRequired(true).setMaxLength(500)));

const answers = ['Yes.', 'No.', 'Probably.', 'Unlikely.', 'Ask again later.', 'The signs point to yes.', 'The signs point to no.'];

export async function execute(interaction) {
  const action = interaction.options.getSubcommand();
  if (action === 'coinflip') return interaction.reply(randomInt(0, 2) ? '🪙 Heads!' : '🪙 Tails!');
  if (action === 'roll') {
    const sides = interaction.options.getInteger('sides') ?? 6;
    return interaction.reply('🎲 You rolled **' + randomInt(1, sides + 1) + '** (d' + sides + ').');
  }
  if (action === 'magic8ball') {
    const question = interaction.options.getString('question', true);
    return interaction.reply('🎱 ' + answers[randomInt(0, answers.length)]);
  }
  if (action === 'choose') {
    const options = interaction.options.getString('options', true).split(',').map((item) => item.trim()).filter(Boolean);
    if (options.length < 2 || options.length > 20 || options.some((item) => item.length > 80)) return interaction.reply({ content: 'Provide 2–20 options, each up to 80 characters.', ephemeral: true });
    return interaction.reply('I choose: **' + options[randomInt(0, options.length)] + '**');
  }
}
