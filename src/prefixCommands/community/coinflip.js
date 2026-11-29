import { randomInt } from 'node:crypto';
export const name = 'coinflip';
export const description = 'Flip a virtual coin.';
export const category = 'Community';
export async function execute(message) {
  await message.reply(randomInt(2) ? '🪙 Heads!' : '🪙 Tails!');
}