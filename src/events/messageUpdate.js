import { emitLog } from '../logging/service.js';
export const name = 'messageUpdate';
export async function execute(client, oldMessage, newMessage) {
  const message = newMessage ?? oldMessage;
  if (!message?.guild) return;
  if (message.author?.bot) return;
  await emitLog(message.guild, 'message_edit', {
    title: 'Message edited',
    description: 'A message was edited. Message content and attachment data are intentionally not recorded.',
    fields: [
      { name: 'Author ID', value: message.author?.id ?? 'Unavailable', inline: true },
      { name: 'Channel ID', value: message.channelId ?? 'Unavailable', inline: true },
      { name: 'Message ID', value: message.id ?? 'Unavailable', inline: true },
    ],
  });
}
