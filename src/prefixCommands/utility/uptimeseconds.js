export const name = 'uptimeseconds';
export const description = 'Show bot uptime in seconds.';
export const category = 'Utility';
export async function execute(message, args, client) {
  const seconds = Math.floor((client.uptime ?? 0) / 1000);
  await message.reply(`KIRTI uptime: **${seconds.toLocaleString()} seconds**.`);
}