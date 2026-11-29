import { emitLog } from '../logging/service.js';
export const name = 'channelDelete';
export async function execute(client, channel) {
  if (!channel?.guild) return;
  await emitLog(channel.guild, 'channel_delete', { title: 'Channel deleted', description: 'A server channel was deleted.', fields: [{ name: 'Channel', value: channel.name ?? 'Unknown' }, { name: 'Channel ID', value: channel.id }, { name: 'Type', value: String(channel.type) }] });
}
