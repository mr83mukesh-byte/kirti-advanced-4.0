import { randomInt } from 'node:crypto';
export const name = 'choose';
export const description = 'Choose one item from a comma-separated list.';
export const category = 'Community';
export async function execute(message, args) {
  const options = args.join(' ').split(',').map(value => value.trim()).filter(Boolean);
  if (options.length < 2 || options.length > 20 || options.some(value => value.length > 100)) {
    return message.reply('Usage: +choose option one, option two (2–20 options, max 100 characters each).');
  }
  await message.reply(`I choose: **${options[randomInt(options.length)]}**`);
}