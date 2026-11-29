import { emitLog } from '../logging/service.js';

export const name = 'messageDeleteBulk';

export async function execute(client, messages, channel) {
  const guild = channel?.guild || messages?.first?.()?.guild;
  if (!guild || !messages?.size) return;
  await emitLog(guild, 'message_delete_bulk', {
    title: 'Bulk messages deleted',
    description: 'A bulk message deletion occurred. Message content is intentionally not recorded.',
    fields: [{ name: 'Deleted count', value: String(messages.size), inline: true }, { name: 'Channel', value: channel?.id ? '<#' + channel.id + '>' : 'Unavailable', inline: true }],
  });
}
