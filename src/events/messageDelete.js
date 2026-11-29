import { emitLog } from '../logging/service.js';
export const name = 'messageDelete';
export async function execute(client, message) {
  if (!message?.guild) return;
  if (message.author?.bot) return;
  await emitLog(message.guild, 'message_delete', {
    title: 'Message deleted',
    description: 'A message was deleted. Message content is intentionally not recorded.',
    fields: [
      { name: 'Author ID', value: message.author?.id ?? 'Unavailable', inline: true },
      { name: 'Channel ID', value: message.channelId ?? 'Unavailable', inline: true },
      { name: 'Message ID', value: message.id ?? 'Unavailable', inline: true },
    ],
  });
}
