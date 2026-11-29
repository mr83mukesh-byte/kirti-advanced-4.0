import { emitLog } from '../logging/service.js';

export const name = 'channelUpdate';

function summarizeOverwriteChanges(oldChannel, newChannel) {
  const oldOverwrites = new Map(oldChannel.permissionOverwrites.cache.map((overwrite) => [overwrite.id, overwrite]));
  const newOverwrites = new Map(newChannel.permissionOverwrites.cache.map((overwrite) => [overwrite.id, overwrite]));
  let added = 0;
  let removed = 0;
  let changed = 0;

  for (const [id, next] of newOverwrites) {
    const previous = oldOverwrites.get(id);
    if (!previous) {
      added += 1;
    } else if (previous.allow.bitfield !== next.allow.bitfield || previous.deny.bitfield !== next.deny.bitfield) {
      changed += 1;
    }
  }
  for (const id of oldOverwrites.keys()) {
    if (!newOverwrites.has(id)) removed += 1;
  }

  if (!added && !removed && !changed) return null;
  return `Permission overwrites changed (added: ${added}, updated: ${changed}, removed: ${removed}). Specific permission values are omitted.`;
}

export async function execute(client, oldChannel, newChannel) {
  if (!newChannel?.guild) return;
  const changed = [];
  if (oldChannel.name !== newChannel.name) changed.push('name');
  if (oldChannel.type !== newChannel.type) changed.push('type');
  if (oldChannel.parentId !== newChannel.parentId) changed.push('category');
  if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) changed.push('slowmode');

  const overwriteSummary = summarizeOverwriteChanges(oldChannel, newChannel);
  if (overwriteSummary) changed.push('permission overwrites');
  if (!changed.length) return;

  const description = [`Changed properties: ${changed.join(', ')}.`, overwriteSummary].filter(Boolean).join(' ');
  await emitLog(newChannel.guild, 'channel_update', {
    title: 'Channel updated',
    description: `${description} Channel topics and message content are not recorded.`,
    fields: [
      { name: 'Channel', value: newChannel.name ?? 'Unknown' },
      { name: 'Channel ID', value: newChannel.id },
    ],
  });
}
