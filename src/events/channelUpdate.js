import { emitLog } from '../logging/service.js';
export const name = 'channelUpdate';
export async function execute(client, oldChannel, newChannel) {
  if (!newChannel?.guild) return;
  const changed = [];
  if (oldChannel.name !== newChannel.name) changed.push('name');
  if (oldChannel.type !== newChannel.type) changed.push('type');
  if (oldChannel.parentId !== newChannel.parentId) changed.push('category');
  if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) changed.push('slowmode');
  if (!changed.length) return;
  await emitLog(newChannel.guild, 'channel_update', { title: 'Channel updated', description: `Changed properties: ${changed.join(', ')}. Channel topics and message content are not recorded.`, fields: [{ name: 'Channel', value: newChannel.name ?? 'Unknown' }, { name: 'Channel ID', value: newChannel.id }] });
}
