import { randomInt } from 'node:crypto';

export const name = 'fun';
export const description = 'Play coinflip, dice, 8-ball and random choice games.';
export const category = 'Community';

const answers = ['Yes.', 'No.', 'Probably.', 'Unlikely.', 'Ask again later.', 'The signs point to yes.', 'The signs point to no.'];

export async function execute(message, args) {
  const [action = 'coinflip', ...values] = args;
  if (action === 'coinflip') return message.reply(randomInt(0, 2) ? '🪙 Heads!' : '🪙 Tails!');
  if (action === 'roll') {
    const sides = Number(values[0] || 6);
    if (!Number.isInteger(sides) || sides < 2 || sides > 100) return message.reply('Usage: +fun roll <2-100>');
    return message.reply('🎲 You rolled **' + randomInt(1, sides + 1) + '** (d' + sides + ').');
  }
  if (action === '8ball') {
    if (!values.length) return message.reply('Usage: +fun 8ball <question>');
    return message.reply('🎱 ' + answers[randomInt(0, answers.length)]);
  }
  if (action === 'choose') {
    const options = values.join(' ').split(',').map((item) => item.trim()).filter(Boolean);
    if (options.length < 2 || options.length > 20 || options.some((item) => item.length > 80)) return message.reply('Provide 2–20 comma-separated options, each up to 80 characters.');
    return message.reply('I choose: **' + options[randomInt(0, options.length)] + '**');
  }
  return message.reply('Usage: +fun coinflip|roll [sides]|8ball <question>|choose <option1, option2>');
}
