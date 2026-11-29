import { dispatchPrefixCommand } from '../handlers/prefixCommandHandler.js';
import { inspectMessage } from '../moderation/security.js';
import { serverFeatureStore } from '../database/serverFeatures.js';
import { awardMessageXp } from '../features/levels.js';

export const name = 'messageCreate';

export async function execute(client, message) {
  const removed = await inspectMessage(message);
  if (removed || !message.guild) return;
  const prefix = serverFeatureStore.getSettings(message.guild.id).prefix;
  if (!message.content?.startsWith(prefix)) await awardMessageXp(message);
  await dispatchPrefixCommand(message, client, prefix);
}
