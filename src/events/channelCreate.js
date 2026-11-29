import { emitLog } from '../logging/service.js';
export const name = 'channelCreate';
export async function execute(client, channel) {
  if (!channel?.guild) return;
  await emitLog(channel.guild, 'channel_create', { title: 'Channel created', description: 'A server channel was created.', fields: [{ name: 'Channel', value: channel.name ?? 'Unknown' }, { name: 'Channel ID', value: channel.id }, { name: 'Type', value: String(channel.type) }] });
}
