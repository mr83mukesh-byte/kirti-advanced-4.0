export const name = 'servericon';
export const description = 'Show this server’s icon.';
export const category = 'Server';
export async function execute(message) {
  const url = message.guild.iconURL({ size: 1024 });
  if (!url) return message.reply('This server has no custom icon.');
  await message.reply({ content: url });
}