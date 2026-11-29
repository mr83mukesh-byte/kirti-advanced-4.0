import { randomInt } from 'node:crypto';
import { SlashCommandBuilder } from 'discord.js';

export const category = 'Community';
export const data = new SlashCommandBuilder()
  .setName('community-tools')
  .setDescription('Lightweight community activities.')
  .addSubcommand((s) => s.setName('would-you-rather').setDescription('Post a friendly would-you-rather question.'))
  .addSubcommand((s) => s.setName('icebreaker').setDescription('Get a conversation starter.'))
  .addSubcommand((s) => s.setName('compliment').setDescription('Generate a friendly, non-personal compliment.'))
  .addSubcommand((s) => s.setName('rps').setDescription('Play rock-paper-scissors.')
    .addStringOption((o) => o.setName('choice').setDescription('Your move').setRequired(true)
      .addChoices({ name: 'Rock', value: 'rock' }, { name: 'Paper', value: 'paper' }, { name: 'Scissors', value: 'scissors' })))
  .addSubcommand((s) => s.setName('team-split').setDescription('Split mentioned members into two random teams.')
    .addStringOption((o) => o.setName('members').setDescription('Mention 2–20 members').setRequired(true).setMaxLength(1000)))
  .addSubcommand((s) => s.setName('random-number').setDescription('Generate a random whole number from 1 to 100.'))
  .addSubcommand((s) => s.setName('daily-question').setDescription('Get a random question for your community.'))
  .addSubcommand((s) => s.setName('random-color').setDescription('Generate a random hex color.'))
  .addSubcommand((s) => s.setName('fortune-cookie').setDescription('Get a short, lighthearted fortune.'));

const choose = (items) => items[randomInt(0, items.length)];
const questions = [
  'Would you rather explore the ocean or outer space?',
  'Would you rather be able to speak every language or play every instrument?',
  'Would you rather visit the past or see one day in the future?',
  'Would you rather have a tiny dragon or a friendly robot?',
  'Would you rather master art or master music?',
];
const icebreakers = [
  'What is one skill you would like to learn this year?',
  'Which fictional world would you visit for one day?',
  'What game do you keep coming back to?',
  'What is a small thing that made your day better?',
  'If you could instantly learn one language, which would it be?',
];
const compliments = [
  'Your curiosity can take you a long way.',
  'Your effort matters, even when progress feels slow.',
  'You bring a useful perspective to the conversation.',
  'Keep asking thoughtful questions and learning.',
];
const fortunes = [
  'A new idea may become your next favorite project.',
  'Small steps can lead to a useful discovery.',
  'A patient approach will help you solve a tricky problem.',
  'Today is a good day to learn something unexpected.',
];
export async function execute(interaction) {
  const action = interaction.options.getSubcommand();
  if (action === 'would-you-rather') return interaction.reply(choose(questions));
  if (action === 'icebreaker') return interaction.reply(choose(icebreakers));
  if (action === 'compliment') return interaction.reply(choose(compliments));
  if (action === 'fortune-cookie') return interaction.reply('🥠 ' + choose(fortunes));
  if (action === 'daily-question') return interaction.reply('💬 ' + choose(icebreakers));
  if (action === 'random-color') {
    const hex = '#' + randomInt(0, 0x1000000).toString(16).padStart(6, '0').toUpperCase();
    return interaction.reply({ content: 'Random color: **' + hex + '**', ephemeral: true });
  }
  if (action === 'random-number') return interaction.reply({ content: '🎯 Random number: **' + randomInt(1, 101) + '**', ephemeral: true });
  if (action === 'rps') {
    const user = interaction.options.getString('choice', true);
    const bot = choose(['rock', 'paper', 'scissors']);
    const outcome = user === bot ? 'It is a tie.' :
      (user === 'rock' && bot === 'scissors') || (user === 'paper' && bot === 'rock') || (user === 'scissors' && bot === 'paper') ? 'You win!' : 'I win!';
    return interaction.reply('You: **' + user + '** · KIRTI: **' + bot + '**\n' + outcome);
  }
  if (action === 'team-split') {
    const raw = interaction.options.getString('members', true);
    const ids = [...new Set([...raw.matchAll(/<@!?(\d{17,20})>/gu)].map((match) => match[1]))];
    if (!interaction.guild) return interaction.reply({ content: 'Use this command in a server.', ephemeral: true });
    if (ids.length < 2 || ids.length > 20) return interaction.reply({ content: 'Mention between 2 and 20 unique server members.', ephemeral: true });
    const validIds = [];
    for (const id of ids) {
      const member = await interaction.guild.members.fetch(id).catch(() => null);
      if (member) validIds.push(member.id);
    }
    if (validIds.length < 2) return interaction.reply({ content: 'At least two mentioned users must be members of this server.', ephemeral: true });
    ids.splice(0, ids.length, ...validIds);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = randomInt(0, i + 1);
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const first = ids.filter((_, index) => index % 2 === 0);
    const second = ids.filter((_, index) => index % 2 === 1);
    return interaction.reply({ content: '**Team A**\n' + first.map((id) => '<@' + id + '>').join(', ') + '\n\n**Team B**\n' + second.map((id) => '<@' + id + '>').join(', '), allowedMentions: { users: ids } });
  }
}
