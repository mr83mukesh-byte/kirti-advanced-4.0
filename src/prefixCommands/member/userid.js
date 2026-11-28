export const name = 'userid';
export const description = 'Get a Discord user ID.';
export const category = 'Member';

export async function execute(message, args, client) {
  const user = message.mentions.users.first()
    ?? (args[0] ? await client.users.fetch(args[0]).catch(() => null) : message.author);
  if (!user) {
    await message.reply('Could not find that user. Mention them or provide a valid user ID.');
    return;
  }
  await message.reply(`${user.tag}: \`${user.id}\``);
}
