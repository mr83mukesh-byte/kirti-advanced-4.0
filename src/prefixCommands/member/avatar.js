export const name = 'avatar';
export const description = 'Show a user avatar.';
export const category = 'Member';

export async function execute(message, args, client) {
  const member = message.mentions.users.first()
    ?? (args[0] ? await client.users.fetch(args[0]).catch(() => null) : message.author);
  if (!member) {
    await message.reply('Could not find that user. Mention them or provide a valid user ID.');
    return;
  }
  await message.reply({ files: [member.displayAvatarURL({ size: 512, extension: 'png' })] });
}
