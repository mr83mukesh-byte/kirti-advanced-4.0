import { randomInt } from 'node:crypto';
export const name = 'dice';
export const description = 'Roll a virtual die with 2–100 sides.';
export const category = 'Community';
export async function execute(message, args) {
  const sides = Number(args[0] ?? 6);
  if (!Number.isInteger(sides) || sides < 2 || sides > 100) return message.reply('Usage: +dice [2–100 sides]');
  await message.reply(`🎲 You rolled **${randomInt(1, sides + 1)}** on a d${sides}.`);
}