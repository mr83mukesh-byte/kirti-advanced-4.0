import { emitLog } from '../logging/service.js';

export const name = 'messageUpdate';

export async function execute(client, oldMessage, newMessage) {
  const message = newMessage ?? oldMessage;
  if (!message?.guild) return;
  // Missing author data is common for uncached/partial messages; fail closed to prevent logging loops.
  if (message.partial || !message.author) return;
  if (message.author.id === client.user?.id || message.author.bot) return;

  await emitLog(message.guild, 'message_edit', {
    title: 'Message edited',
    description: 'A message was edited. Message content and attachment data are intentionally not recorded.',
    fields: [
      { name: 'Author ID', value: message.author.id, inline: true },
      { name: 'Channel ID', value: message.channelId ?? 'Unavailable', inline: true },
      { name: 'Message ID', value: message.id ?? 'Unavailable', inline: true },
    ],
  });
}
