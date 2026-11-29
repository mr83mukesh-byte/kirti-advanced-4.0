export const name = 'serverbanner';
export const description = 'Show this server’s banner when available.';
export const category = 'Server';
export async function execute(message) {
  const guild = await message.guild.fetch();
  const url = guild.bannerURL({ size: 1024 });
  if (!url) return message.reply('This server has no banner set.');
  await message.reply({ content: url });
}