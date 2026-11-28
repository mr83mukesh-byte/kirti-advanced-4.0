import { EmbedBuilder } from 'discord.js';

export const name = 'uptime';
export const description = 'Show how long the bot has been running.';
export const category = 'Utility';

export function uptimePayload(client) {
  const seconds = Math.max(0, Math.floor(client.uptime / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  parts.push(`${secs}s`);
  return {
    embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('KIRTI Uptime').setDescription(parts.join(' '))],
  };
}

export async function execute(message, args, client) {
  await message.reply(uptimePayload(client));
}
